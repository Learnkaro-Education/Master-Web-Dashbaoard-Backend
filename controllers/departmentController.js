const pool = require("../config/db");

const validateDepartment = (body) => {
  const { name, slug } = body;

  if (!name || !String(name).trim()) {
    return "Department name is required.";
  }

  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return "Enter a valid slug using lowercase letters, numbers and hyphens.";
  }

  return null;
};

exports.getDepartments = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, slug, is_active, created_at
       FROM departments
       ORDER BY name ASC`
    );

    res.json({ success: true, departments: result.rows });
  } catch (error) {
    console.error("Get departments:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load departments.",
    });
  }
};

exports.getActiveDepartments = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, name, slug, is_active, created_at
       FROM departments
       WHERE is_active = TRUE
       ORDER BY name ASC`
    );

    res.json({ success: true, departments: result.rows });
  } catch (error) {
    console.error("Get active departments:", error);
    res.status(500).json({
      success: false,
      message: "Unable to load departments.",
    });
  }
};

exports.createDepartment = async (req, res) => {
  try {
    const validationError = validateDepartment(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const { name, slug, is_active = true } = req.body;

    const result = await pool.query(
      `INSERT INTO departments (name, slug, is_active)
       VALUES ($1, $2, $3)
       RETURNING id, name, slug, is_active, created_at, updated_at`,
      [name.trim(), slug.trim().toLowerCase(), is_active]
    );

    res.status(201).json({
      success: true,
      message: "Department created successfully.",
      department: result.rows[0],
    });
  } catch (error) {
    console.error("Create department:", error);

    if (error.code === "23505") {
      const field = error.detail?.includes("name") ? "name" : "slug";
      return res.status(409).json({
        success: false,
        message: `A department with this ${field} already exists.`,
      });
    }

    res.status(500).json({
      success: false,
      message: "Unable to create department.",
    });
  }
};

exports.updateDepartment = async (req, res) => {
  try {
    const validationError = validateDepartment(req.body);

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const { name, slug, is_active } = req.body;
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID.",
      });
    }

    const existing = await pool.query(
      `SELECT id FROM departments WHERE id = $1`,
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Department not found.",
      });
    }

    // Default is_active to true if not provided (maintains existing behavior)
    const activeValue = typeof is_active === "boolean" ? is_active : true;

    const result = await pool.query(
      `UPDATE departments
       SET name = $1, slug = $2, is_active = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING id, name, slug, is_active, created_at, updated_at`,
      [name.trim(), slug.trim().toLowerCase(), activeValue, id]
    );

    res.json({
      success: true,
      message: "Department updated successfully.",
      department: result.rows[0],
    });
  } catch (error) {
    console.error("Update department:", error);

    if (error.code === "23505") {
      const field = error.detail?.includes("name") ? "name" : "slug";
      return res.status(409).json({
        success: false,
        message: `A department with this ${field} already exists.`,
      });
    }

    res.status(500).json({
      success: false,
      message: "Unable to update department.",
    });
  }
};

exports.updateDepartmentStatus = async (req, res) => {
  try {
    if (typeof req.body.is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active must be true or false.",
      });
    }

    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID.",
      });
    }

    const existing = await pool.query(
      `SELECT id FROM departments WHERE id = $1`,
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Department not found.",
      });
    }

    const result = await pool.query(
      `UPDATE departments
       SET is_active = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, slug, is_active, created_at, updated_at`,
      [req.body.is_active, id]
    );

    res.json({
      success: true,
      message: "Department status updated.",
      department: result.rows[0],
    });
  } catch (error) {
    console.error("Update department status:", error);
    res.status(500).json({
      success: false,
      message: "Unable to update department status.",
    });
  }
};

exports.deleteDepartment = async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid department ID.",
      });
    }

    const staffCount = await pool.query(
      `SELECT COUNT(*) FROM staff WHERE department_id = $1 AND is_active = TRUE`,
      [id]
    );

    if (Number(staffCount.rows[0].count) > 0) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete department with active employees. Please reassign them first.",
      });
    }

    const appCount = await pool.query(
      `SELECT COUNT(*) FROM department_applications WHERE department_id = $1`,
      [id]
    );

    if (Number(appCount.rows[0].count) > 0) {
      return res.status(409).json({
        success: false,
        message: "Cannot delete department with assigned applications. Please remove assignments first.",
      });
    }

    const result = await pool.query(
      `DELETE FROM departments WHERE id = $1 RETURNING id`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Department not found.",
      });
    }

    res.json({
      success: true,
      message: "Department deleted successfully.",
    });
  } catch (error) {
    console.error("Delete department:", error);
    res.status(500).json({
      success: false,
      message: "Unable to delete department.",
    });
  }
};