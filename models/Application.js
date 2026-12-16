const pool = require("../config/db");

const Application = {
    async getAll() {
        const result = await pool.query(`
      SELECT *
      FROM applications
      ORDER BY sort_order ASC, id ASC
    `);

        return result.rows;
    },

    async getActive() {
        const result = await pool.query(`
      SELECT *
      FROM applications
      WHERE is_active = TRUE
      ORDER BY sort_order ASC, id ASC
    `);

        return result.rows;
    },

    async getById(id) {
        const result = await pool.query(
            `SELECT * FROM applications WHERE id = $1`,
            [id]
        );

        return result.rows[0] || null;
    },

    async create(data, createdBy) {
        const {
            slug,
            name,
            category,
            icon,
            type,
            url,
            description,
            sort_order,
        } = data;

        const result = await pool.query(
            `INSERT INTO applications
       (slug, name, category, icon, type, url, description, sort_order, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
            [
                slug,
                name,
                category || "Other",
                icon || "app-window",
                type || "external",
                url || null,
                description || null,
                Number(sort_order) || 0,
                createdBy || null,
            ]
        );

        return result.rows[0];
    },

    async update(id, data) {
        const {
            slug,
            name,
            category,
            icon,
            type,
            url,
            description,
            sort_order,
        } = data;

        const result = await pool.query(
            `UPDATE applications
       SET slug = $1,
           name = $2,
           category = $3,
           icon = $4,
           type = $5,
           url = $6,
           description = $7,
           sort_order = $8,
           updated_at = NOW()
       WHERE id = $9
       RETURNING *`,
            [
                slug,
                name,
                category || "Other",
                icon || "app-window",
                type || "external",
                url || null,
                description || null,
                Number(sort_order) || 0,
                id,
            ]
        );

        return result.rows[0] || null;
    },

    async setStatus(id, isActive) {
        const result = await pool.query(
            `UPDATE applications
       SET is_active = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
            [isActive, id]
        );

        return result.rows[0] || null;
    },

    async delete(id) {
        const result = await pool.query(
            `DELETE FROM applications WHERE id = $1 RETURNING id`,
            [id]
        );

        return result.rowCount > 0;
    },

    async getByDepartment(departmentId) {
        const result = await pool.query(
            `SELECT
          a.id,
          a.slug,
          a.name,
          a.category,
          a.icon,
          a.type,
          a.url,
          a.description,
          a.sort_order
       FROM applications a
       INNER JOIN department_applications da
          ON da.application_id = a.id
       WHERE da.department_id = $1
          AND a.is_active = TRUE
          AND EXISTS (
            SELECT 1
            FROM departments d
            WHERE d.id = da.department_id
              AND d.is_active = TRUE
        )
       ORDER BY da.sort_order ASC, a.sort_order ASC, a.id ASC`,
            [departmentId]
        );

        return result.rows;
    },

    async assignDepartments(applicationId, assignments) {
        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            // Replace the department assignments for this application.
            await client.query(
                `DELETE FROM department_applications
         WHERE application_id = $1`,
                [applicationId]
            );

            for (const assignment of assignments) {
                await client.query(
                    `INSERT INTO department_applications
           (department_id, application_id, sort_order)
           VALUES ($1, $2, $3)
           ON CONFLICT (department_id, application_id)
           DO UPDATE SET sort_order = EXCLUDED.sort_order`,
                    [
                        assignment.department_id,
                        applicationId,
                        Number(assignment.sort_order) || 0,
                    ]
                );
            }

            await client.query("COMMIT");
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    },

    async getDepartments(applicationId) {
        const result = await pool.query(
            `SELECT d.id, d.name, d.slug, da.sort_order
       FROM departments d
       INNER JOIN department_applications da
         ON da.department_id = d.id
       WHERE da.application_id = $1
       ORDER BY d.name ASC`,
            [applicationId]
        );

        return result.rows;
    },

    async getAllDepartments() {
        const result = await pool.query(
            `SELECT id, name, slug
       FROM departments
       WHERE is_active = TRUE
       ORDER BY name ASC`
        );

        return result.rows;
    },

    async getAllDepartmentIds() {
        const result = await pool.query(
            `SELECT id FROM departments ORDER BY name ASC`
        );

        return result.rows.map((row) => Number(row.id));
    },
};

module.exports = Application;