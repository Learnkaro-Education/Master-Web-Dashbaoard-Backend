const pool = require("../config/db");

async function createTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS super_admins (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      mobile VARCHAR(15) UNIQUE NOT NULL,
      role VARCHAR(30) NOT NULL DEFAULT 'super_admin',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

async function findActiveByMobile(mobile) {
  const result = await pool.query(
    `SELECT id, mobile, role, is_active
     FROM super_admins
     WHERE mobile = $1 AND is_active = TRUE
     LIMIT 1`,
    [mobile]
  );

  return result.rows[0] || null;
}

async function findById(id) {
  const result = await pool.query(
    `SELECT id, mobile, role, is_active
     FROM super_admins
     WHERE id = $1 AND is_active = TRUE
     LIMIT 1`,
    [id]
  );

  return result.rows[0] || null;
}

async function createSuperAdmin(mobile) {
  const result = await pool.query(
    `INSERT INTO super_admins (mobile)
     VALUES ($1)
     ON CONFLICT (mobile) DO NOTHING
     RETURNING id, mobile, role, is_active`,
    [mobile]
  );

  if (result.rows[0]) return result.rows[0];

  return findActiveByMobile(mobile);
}

module.exports = {
  createTable,
  findActiveByMobile,
  findById,
  createSuperAdmin,
};
