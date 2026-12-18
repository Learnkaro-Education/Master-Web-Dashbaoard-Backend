const pool = require("../config/db");
const { normalizePermissions } = require("../utils/permissions");

function withPermissions(row) {
  if (!row) return row;
  return { ...row, permissions: normalizePermissions(row.permissions) };
}

const Staff = {
  async findActiveByMobile(mobile) {
    const result = await pool.query(
      `SELECT
          s.id,
          s.full_name,
          s.mobile,
          s.email,
          s.department_id,
          s.role,
          s.is_active,
          s.permissions,
          d.name AS department_name,
          d.slug AS department_slug
       FROM staff s
       LEFT JOIN departments d ON d.id = s.department_id
       WHERE s.mobile = $1
         AND s.is_active = TRUE
         AND (d.id IS NULL OR d.is_active = TRUE)
       LIMIT 1`,
      [mobile]
    );

    return withPermissions(result.rows[0]) || null;
  },

  async findById(id) {
    const result = await pool.query(
      `SELECT
          s.id,
          s.full_name,
          s.mobile,
          s.email,
          s.department_id,
          s.role,
          s.is_active,
          s.permissions,
          d.name AS department_name,
          d.slug AS department_slug
       FROM staff s
       LEFT JOIN departments d ON d.id = s.department_id
       WHERE s.id = $1
         AND s.is_active = TRUE
       LIMIT 1`,
      [id]
    );

    return withPermissions(result.rows[0]) || null;
  },

  async create({
    full_name,
    mobile,
    email = null,
    department_id = null,
    role = "employee",
    permissions = {},
  }) {
    const result = await pool.query(
      `INSERT INTO staff
       (full_name, mobile, email, department_id, role, permissions)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        full_name,
        mobile,
        email,
        department_id,
        role,
        JSON.stringify(normalizePermissions(permissions)),
      ]
    );

    return withPermissions(result.rows[0]);
  },

  async getAll() {
    const result = await pool.query(
      `SELECT
          s.id,
          s.full_name,
          s.mobile,
          s.email,
          s.department_id,
          s.role,
          s.is_active,
          s.permissions,
          s.created_at,
          d.name AS department_name
       FROM staff s
       LEFT JOIN departments d ON d.id = s.department_id
       ORDER BY s.created_at DESC`
    );

    return result.rows.map(withPermissions);
  },

  async updateDepartment(id, department_id) {
    const result = await pool.query(
      `UPDATE staff
       SET department_id = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [department_id, id]
    );

    return result.rows[0] || null;
  },

  async setStatus(id, is_active) {
    const result = await pool.query(
      `UPDATE staff
       SET is_active = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING id, full_name, mobile, is_active`,
      [is_active, id]
    );

    return result.rows[0] || null;
  },

  async remove(id) {
    const result = await pool.query(
      `DELETE FROM staff WHERE id = $1 RETURNING id`,
      [id]
    );

    return result.rows[0] || null;
  },

  async update(id, { full_name, mobile, email, department_id }) {
    const result = await pool.query(
      `UPDATE staff
       SET full_name = $1, mobile = $2, email = $3, department_id = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [full_name, mobile, email, department_id, id]
    );

    return result.rows[0] || null;
  },

  async updatePermissions(id, permissions) {
    const result = await pool.query(
      `UPDATE staff
       SET permissions = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [JSON.stringify(normalizePermissions(permissions)), id]
    );

    return withPermissions(result.rows[0]) || null;
  },
};

module.exports = Staff;