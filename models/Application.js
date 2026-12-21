const pool = require("../config/db");

// Columns returned for an application. sort_order is the VIEWER'S own position:
// their saved personal order if they have one, otherwise the default order.
const APP_COLUMNS = `
  a.id, a.slug, a.name, a.category, a.icon, a.type, a.url, a.description,
  a.is_active, a.created_by, a.created_at, a.updated_at,
  COALESCE(uao.sort_order, a.sort_order) AS sort_order`;

const personalJoin = (typeParam, idParam) => `
  LEFT JOIN user_application_order uao
    ON uao.application_id = a.id
   AND uao.user_type = ${typeParam}
   AND uao.user_id = ${idParam}`;

const ORDER_BY = `ORDER BY COALESCE(uao.sort_order, a.sort_order) ASC, LOWER(a.name) ASC, a.id ASC`;

// viewer = { type: "super_admin" | "staff", id }
const viewerOrNone = (viewer) =>
  viewer && viewer.id ? [viewer.type, viewer.id] : [null, null];

const Application = {
    async getAll(viewer) {
        const result = await pool.query(
            `SELECT ${APP_COLUMNS}
       FROM applications a
       ${personalJoin("$1", "$2")}
       ${ORDER_BY}`,
            viewerOrNone(viewer)
        );

        return result.rows;
    },

    async count() {
        const result = await pool.query(`SELECT COUNT(*)::int AS total FROM applications`);

        return result.rows[0].total;
    },

    async getActive(viewer) {
        const result = await pool.query(
            `SELECT ${APP_COLUMNS}
       FROM applications a
       ${personalJoin("$1", "$2")}
       WHERE a.is_active = TRUE
       ${ORDER_BY}`,
            viewerOrNone(viewer)
        );

        return result.rows;
    },

    // Moves one application to a position in THIS viewer's own list.
    // The viewer's whole list is saved as 0..n-1, so the result is exact and
    // nobody else's order is touched.
    async setUserPosition(viewer, applicationId, position) {
        const client = await pool.connect();

        try {
            await client.query("BEGIN");

            const current = await client.query(
                `SELECT a.id
         FROM applications a
         ${personalJoin("$1", "$2")}
         ${ORDER_BY}`,
                [viewer.type, viewer.id]
            );

            const ids = current.rows
                .map((row) => String(row.id))
                .filter((id) => id !== String(applicationId));

            const target = Math.max(0, Math.min(Number(position) || 0, ids.length));
            ids.splice(target, 0, String(applicationId));

            await client.query(
                `INSERT INTO user_application_order
           (user_type, user_id, application_id, sort_order)
         SELECT $1, $2, x.application_id, x.position
         FROM unnest($3::bigint[], $4::int[]) AS x(application_id, position)
         ON CONFLICT (user_type, user_id, application_id)
         DO UPDATE SET sort_order = EXCLUDED.sort_order, updated_at = NOW()`,
                [viewer.type, viewer.id, ids, ids.map((_, index) => index)]
            );

            await client.query("COMMIT");
        } catch (error) {
            await client.query("ROLLBACK");
            throw error;
        } finally {
            client.release();
        }
    },

    async getById(id, viewer) {
        const [type, userId] = viewerOrNone(viewer);
        const result = await pool.query(
            `SELECT ${APP_COLUMNS}
       FROM applications a
       ${personalJoin("$2", "$3")}
       WHERE a.id = $1`,
            [id, type, userId]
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
        } = data;

        // sort_order is NOT updated here: the order is personal to each user.
        const result = await pool.query(
            `UPDATE applications
       SET slug = $1,
           name = $2,
           category = $3,
           icon = $4,
           type = $5,
           url = $6,
           description = $7,
           updated_at = NOW()
       WHERE id = $8
       RETURNING *`,
            [
                slug,
                name,
                category || "Other",
                icon || "app-window",
                type || "external",
                url || null,
                description || null,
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

    async getByDepartment(departmentId, viewer) {
        const [type, userId] = viewerOrNone(viewer);
        const result = await pool.query(
            `SELECT ${APP_COLUMNS}
       FROM applications a
       INNER JOIN department_applications da
          ON da.application_id = a.id
       ${personalJoin("$2", "$3")}
       WHERE da.department_id = $1
          AND a.is_active = TRUE
          AND EXISTS (
            SELECT 1
            FROM departments d
            WHERE d.id = da.department_id
              AND d.is_active = TRUE
        )
       ${ORDER_BY}`,
            [departmentId, type, userId]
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