const Application = require("../models/Application");

const validApplication = (body) => {
  const {
    slug,
    name,
    type,
    url,
  } = body;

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
    const applications = await Application.getAll();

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

    const applications = await Application.getByDepartment(departmentId);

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
    const validationError = validApplication(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const application = await Application.create(
      req.body,
      req.admin.id
    );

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
    const validationError = validApplication(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const application = await Application.update(
      req.params.id,
      req.body
    );

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }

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

    const application = await Application.setStatus(
      req.params.id,
      req.body.is_active
    );

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }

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