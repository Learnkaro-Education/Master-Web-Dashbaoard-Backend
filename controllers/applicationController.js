const Application = require("../models/Application");

// Identifies who is asking, so each user gets (and saves) their own order.
// Super admins and staff live in different tables, so the type is part of the key.
const viewerOf = (req) => ({
  type: req.user?.role === "super_admin" ? "super_admin" : "staff",
  id: req.user?.id,
});

const validApplication = (body, maxSortOrder) => {
  const {
    slug,
    name,
    type,
    url,
    sort_order: sortOrder,
  } = body;

  // Sort order: whole number from 0 up to the total number of applications.
  if (sortOrder !== undefined && sortOrder !== null && sortOrder !== "") {
    const value = Number(sortOrder);

    if (
      typeof sortOrder === "boolean" ||
      !Number.isInteger(value) ||
      value < 0 ||
      value > maxSortOrder
    ) {
      return `Sort order must be a whole number from 0 to ${maxSortOrder}.`;
    }
  }

  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "Enter a valid slug using lowercase letters, numbers and hyphens.";
  }

  if (!name || !String(name).trim()) {
    return "Application name is required.";
  }

  if (!["external", "internal"].includes(type || "external")) {
    return "Application type must be external or internal.";
  }

  if (type === "external" && url) {
    try {
      const parsed = new URL(url);
      if (!["http:", "https:"].includes(parsed.protocol)) {
        return "Application URL must use HTTP or HTTPS.";
      }
    } catch {
      return "Enter a valid application URL.";
    }
  }

  return null;
};

exports.getAllApplications = async (req, res) => {
  try {
    const applications = await Application.getAll(viewerOf(req));

    const result = await Promise.all(
      applications.map(async (app) => ({
        ...app,
        departments: await Application.getDepartments(app.id),
      }))
    );

    res.json({
      success: true,
      applications: result,
    });
  } catch (error) {
    console.error("Get applications:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load applications.",
    });
  }
};

exports.getMyApplications = async (req, res) => {
  try {
    const departmentId = req.user.department_id;

    if (!departmentId) {
      return res.json({
        success: true,
        applications: [],
        message: "No department assigned to your account.",
      });
    }

    const applications = await Application.getByDepartment(departmentId, viewerOf(req));

    res.json({
      success: true,
      applications,
    });
  } catch (error) {
    console.error("Get assigned applications:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load your applications.",
    });
  }
};

exports.getDepartments = async (req, res) => {
  try {
    const departments = await Application.getAllDepartments();

    res.json({
      success: true,
      departments,
    });
  } catch (error) {
    console.error("Get departments:", error);

    res.status(500).json({
      success: false,
      message: "Unable to load departments.",
    });
  }
};

exports.createApplication = async (req, res) => {
  try {
    // A new application raises the total by one.
    const total = await Application.count();
    const validationError = validApplication(req.body, total + 1);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const viewer = viewerOf(req);

    // The shared default places a new app at the end for everyone;
    // the position typed in the form is saved only for the user who typed it.
    const created = await Application.create(
      { ...req.body, sort_order: total },
      req.admin.id
    );

    if (req.body.sort_order !== undefined && req.body.sort_order !== null && req.body.sort_order !== "") {
      await Application.setUserPosition(viewer, created.id, Number(req.body.sort_order));
    }

    const application = await Application.getById(created.id, viewer);

    res.status(201).json({
      success: true,
      message: "Application created successfully.",
      application,
    });
  } catch (error) {
    console.error("Create application:", error);

    res.status(error.code === "23505" ? 409 : 500).json({
      success: false,
      message:
        error.code === "23505"
          ? "An application with this slug already exists."
          : "Unable to create application.",
    });
  }
};

exports.updateApplication = async (req, res) => {
  try {
    const total = await Application.count();
    const validationError = validApplication(req.body, total);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const viewer = viewerOf(req);

    const updated = await Application.update(
      req.params.id,
      req.body
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }

    // Only this user's own order changes; other users are not affected.
    if (req.body.sort_order !== undefined && req.body.sort_order !== null && req.body.sort_order !== "") {
      await Application.setUserPosition(viewer, updated.id, Number(req.body.sort_order));
    }

    const application = await Application.getById(updated.id, viewer);

    res.json({
      success: true,
      message: "Application updated successfully.",
      application,
    });
  } catch (error) {
    console.error("Update application:", error);

    res.status(error.code === "23505" ? 409 : 500).json({
      success: false,
      message:
        error.code === "23505"
          ? "That application slug is already in use."
          : "Unable to update application.",
    });
  }
};

exports.updateApplicationStatus = async (req, res) => {
  try {
    if (typeof req.body.is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be true or false.",
      });
    }

    const changed = await Application.setStatus(
      req.params.id,
      req.body.is_active
    );

    if (!changed) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }

    const application = await Application.getById(changed.id, viewerOf(req));

    res.json({
      success: true,
      message: "Application status updated.",
      application,
    });
  } catch (error) {
    console.error("Update application status:", error);

    res.status(500).json({
      success: false,
      message: "Unable to update application status.",
    });
  }
};

exports.deleteApplication = async (req, res) => {
  try {
    const deleted = await Application.delete(req.params.id);

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }
    res.json({
      success: true,
      message: "Application deleted successfully.",
    });
  } catch (error) {
    console.error("Delete application:", error);

    res.status(500).json({
      success: false,
      message: "Unable to delete application.",
    });
  }
};

exports.assignDepartments = async (req, res) => {
  try {
    const applicationId = Number(req.params.id);
    const departmentIds = req.body.department_ids;

    if (!Number.isSafeInteger(applicationId) || applicationId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID.",
      });
    }

    if (
      !Array.isArray(departmentIds) ||
      departmentIds.some(
        (id) => !Number.isSafeInteger(Number(id)) || Number(id) <= 0
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "department_ids must be an array of valid IDs.",
      });
    }

    const application = await Application.getById(applicationId);

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }

    const uniqueIds = [...new Set(departmentIds.map(Number))];
    // Validate against ALL departments (not just active) so an inactive dept
    // already assigned to the app can still be kept/resaved.
    const validIds = new Set(await Application.getAllDepartmentIds());

    if (uniqueIds.some((id) => !validIds.has(id))) {
      return res.status(400).json({
        success: false,
        message: "One or more department IDs are invalid.",
      });
    }

    await Application.assignDepartments(
      applicationId,
      uniqueIds.map((department_id, index) => ({
        department_id,
        sort_order: index + 1,
      }))
    );

    res.json({
      success: true,
      message: "Department assignments updated successfully.",
      departments: await Application.getDepartments(applicationId),
    });
  } catch (error) {
    console.error("Assign application departments:", error);

    res.status(500).json({
      success: false,
      message: "Unable to assign application to departments.",
    });
  }
};