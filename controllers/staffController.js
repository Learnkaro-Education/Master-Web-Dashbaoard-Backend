
const Staff = require("../models/Staff");
const Application = require("../models/Application");
const { validatePermissionPayload } = require("../utils/permissions");

function normalizeMobile(value) {
  let mobile = String(value || "").replace(/\D/g, "");

  if (mobile.length === 10) mobile = "91" + mobile;
  else if (mobile.length === 11 && mobile.startsWith("0")) {
    mobile = "91" + mobile.slice(1);
  }

  return /^[1-9]\d{9,14}$/.test(mobile) ? mobile : null;
}

exports.getStaff = async (req, res) => {
  try {
    let staff = await Staff.getAll();

    // Only the Super Admin sees (and can assign) other staff permissions.
    if (req.user.role !== "super_admin") {
      staff = staff.map(({ permissions, ...rest }) => rest);
    }

    res.json({ success: true, staff });
  } catch (error) {
    console.error("Get staff:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load staff.",
    });
  }
};

exports.createStaff = async (req, res) => {
  try {
    const full_name = String(req.body.full_name || "").trim();
    const mobile = normalizeMobile(req.body.mobile);
    const email = req.body.email
      ? String(req.body.email).trim().toLowerCase()
      : null;
    const departmentId = Number(req.body.department_id);

    if (!full_name || !mobile) {
      return res.status(400).json({
        success: false,
        message: "Name and valid mobile number are required.",
      });
    }

    if (!Number.isSafeInteger(departmentId) || departmentId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Select a valid department.",
      });
    }

    const departments = await Application.getAllDepartments();
    const department = departments.find(
      (item) => Number(item.id) === departmentId
    );

    if (!department) {
      return res.status(400).json({
        success: false,
        message: "Department not found or inactive.",
      });
    }

    if (req.user.role === "super_admin" && req.body.permissions) {
      const permissionError = validatePermissionPayload(req.body.permissions);
      if (permissionError) {
        return res.status(400).json({ success: false, message: permissionError });
      }
    }

    const staff = await Staff.create({
      full_name,
      mobile,
      email,
      department_id: departmentId,
      role: "employee",
      // Permissions can only be set by the Super Admin; read is always on.
      permissions:
        req.user.role === "super_admin" && req.body.permissions
          ? req.body.permissions
          : {},
    });

    res.status(201).json({
      success: true,
      message: "Employee added successfully.",
      staff,
    });
  } catch (error) {
    console.error("Create staff:", error);

    res.status(error.code === "23505" ? 409 : 500).json({
      success: false,
      message:
        error.code === "23505"
          ? "Mobile number or email already exists."
          : "Unable to add employee.",
    });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const staffId = Number(req.params.id);
    const departmentId = Number(req.body.department_id);

    if (
      !Number.isSafeInteger(staffId) || staffId <= 0 ||
      !Number.isSafeInteger(departmentId) || departmentId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid employee or department ID.",
      });
    }

    const departments = await Application.getAllDepartments();
    const department = departments.find(
      (item) => Number(item.id) === departmentId
    );

    if (!department) {
      return res.status(400).json({
        success: false,
        message: "Department not found or inactive.",
      });
    }

    const staff = await Staff.updateDepartment(staffId, departmentId);

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    res.json({
      success: true,
      message: "Employee department updated.",
      staff,
    });
  } catch (error) {
    console.error("Update staff department:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update employee department.",
    });
  }
};

exports.updateStaff = async (req, res) => {
  try {
    const staffId = Number(req.params.id);
    const { full_name, mobile, email, department_id } = req.body;

    if (
      !Number.isSafeInteger(staffId) || staffId <= 0 ||
      !full_name || !mobile
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID or missing required fields.",
      });
    }

    const normalizedMobile = normalizeMobile(mobile);
    if (!normalizedMobile) {
      return res.status(400).json({
        success: false,
        message: "Invalid mobile number format.",
      });
    }

    const staff = await Staff.update(
      staffId,
      { full_name, mobile: normalizedMobile, email, department_id }
    );

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    res.json({
      success: true,
      message: "Employee profile updated.",
      staff,
    });
  } catch (error) {
    console.error("Update staff profile:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update employee profile.",
    });
  }
};

exports.deleteStaff = async (req, res) => {
  try {
    const staffId = Number(req.params.id);

    if (!Number.isSafeInteger(staffId) || staffId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID.",
      });
    }

    const staff = await Staff.remove(staffId);

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    res.json({
      success: true,
      message: "Employee deleted successfully.",
    });
  } catch (error) {
    console.error("Delete staff:", error);
    res.status(500).json({
      success: false,
        message: "Unable to delete employee.",
    });
  }
};

exports.getDepartmentOptions = async (req, res) => {
  try {
    const departments = await Application.getAllDepartments();

    res.json({ success: true, departments });
  } catch (error) {
    console.error("Get department options:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load departments.",
    });
  }
};

exports.updateStatus = async (req, res) => {
  try {
    if (typeof req.body.is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be true or false.",
      });
    }

    const staff = await Staff.setStatus(
      req.params.id,
      req.body.is_active
    );

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    res.json({
      success: true,
      message: "Employee status updated.",
      staff,
    });
  } catch (error) {
    console.error("Update staff status:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update employee status.",
    });
  }
};

exports.updatePermissions = async (req, res) => {
  try {
    const staffId = Number(req.params.id);
    const permissions = req.body.permissions || {};

    if (!Number.isSafeInteger(staffId) || staffId <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff ID.",
      });
    }

    const validationError = validatePermissionPayload(permissions);
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const staff = await Staff.updatePermissions(staffId, permissions);

    if (!staff) {
      return res.status(404).json({
        success: false,
        message: "Employee not found.",
      });
    }

    res.json({
      success: true,
      message: "Employee permissions updated.",
      staff,
    });
  } catch (error) {
    console.error("Update staff permissions:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update employee permissions.",
    });
  }
};
