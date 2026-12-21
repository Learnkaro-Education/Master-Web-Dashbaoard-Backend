require("dotenv").config();

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");

const pool = require("./config/db");
const SuperAdmin = require("./models/SuperAdmin");
const authRoutes = require("./routes/authRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const staffRoutes = require("./routes/staffRoutes");
const departmentRoutes = require("./routes/departmentRoutes");

const app = express();

const requiredEnv = [
  "DATABASE_URL",
  "SUPER_ADMIN_MOBILE",
  "JWT_SECRET",
];

for (const key of requiredEnv) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}

function normalizeMobile(value) {
  let mobile = String(value).replace(/\D/g, "");

  if (mobile.length === 10) {
    mobile = "91" + mobile;
  } else if (mobile.length === 11 && mobile.startsWith("0")) {
    mobile = "91" + mobile.slice(1);
  }

  if (!/^[1-9]\d{9,14}$/.test(mobile)) {
    throw new Error("Invalid SUPER_ADMIN_MOBILE");
  }

  return mobile;
}

// Middleware
const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:5173,http://localhost:5180")
  .split(",")
  .map((o) => o.trim());

console.log("FRONTEND_URL from env:", process.env.FRONTEND_URL);
console.log("allowedOrigins:", allowedOrigins);

app.use(
  cors({
    origin: function (origin, callback) {
      console.log("CORS check origin:", origin);
      console.log("allowedOrigins:", allowedOrigins);
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

// Server Health check
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Dil Se Trader - Master Admin Dashboard Backend/API is now in running state!",
    database: "PostgreSQL",
  });
});

// APIs Routes
app.use("/api/auth", authRoutes);
app.use("/api/apps", applicationRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/departments", departmentRoutes);

// Start server
async function startServer() {
  try {
    await pool.query("SELECT NOW()");
    console.log("Connected to PostgreSQL successfully.");

    // Existing Super Admin table
    await SuperAdmin.createTable();
    console.log("Super Admin table initialized.");

    // 1. Applications
    await pool.query(`
    CREATE TABLE IF NOT EXISTS applications (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      slug VARCHAR(100) NOT NULL UNIQUE,
      name VARCHAR(150) NOT NULL,
      category VARCHAR(100) DEFAULT 'Other',
      icon VARCHAR(100) DEFAULT 'app-window',
      type VARCHAR(30) NOT NULL DEFAULT 'external',
      url TEXT NOT NULL,
      description TEXT DEFAULT '',
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

    await pool.query(`
      ALTER TABLE applications
        ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS created_by BIGINT;
    `);

    // 2. Departments
    await pool.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name VARCHAR(120) NOT NULL UNIQUE,
        slug VARCHAR(120) NOT NULL UNIQUE,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await pool.query(`
      ALTER TABLE departments
        ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    `);

    // 3. Staff
    await pool.query(`
      CREATE TABLE IF NOT EXISTS staff (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        full_name VARCHAR(150) NOT NULL,
        mobile VARCHAR(15) NOT NULL UNIQUE,
        email VARCHAR(180) UNIQUE,
        department_id BIGINT
          REFERENCES departments(id) ON DELETE SET NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'employee',
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    // Add permissions column if not exists (for existing databases)
    await pool.query(`
      ALTER TABLE staff
        ADD COLUMN IF NOT EXISTS permissions JSONB NOT NULL DEFAULT '{}'::jsonb;
    `);

    // Initial departments
    await pool.query(`
      INSERT INTO departments (name, slug)
      VALUES
        ('HR', 'hr'),
        ('Sales', 'sales'),
        ('Operations', 'operations'),
        ('Finance', 'finance'),
        ('Marketing', 'marketing'),
        ('Support', 'support'),
        ('Trading', 'trading'),
        ('Other', 'other')
      ON CONFLICT (slug) DO NOTHING;
    `);

    // 4. Department Applications table
    await pool.query(`
    CREATE TABLE IF NOT EXISTS department_applications (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      department_id BIGINT NOT NULL
        REFERENCES departments(id) ON DELETE CASCADE,
      application_id BIGINT NOT NULL
        REFERENCES applications(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (department_id, application_id)
    );
  `);

    // Dedupe + unique index for DBs created before the UNIQUE constraint
    // (required for ON CONFLICT (department_id, application_id) in Application.assignDepartments)
    await pool.query(`
      DELETE FROM department_applications a
      USING department_applications b
      WHERE a.id > b.id
        AND a.department_id = b.department_id
        AND a.application_id = b.application_id;
    `);
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_department_applications_dept_app
      ON department_applications(department_id, application_id);
    `);

    // 5. User Applications table
    await pool.query(`
    CREATE TABLE IF NOT EXISTS user_applications (
      id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
      user_id BIGINT NOT NULL
        REFERENCES staff(id) ON DELETE CASCADE,
      application_id BIGINT NOT NULL
        REFERENCES applications(id) ON DELETE CASCADE,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

    // 6. Personal application order (one row per user per application).
    // user_type keeps super admin and staff ids apart (they live in different tables).
    await pool.query(`
      CREATE TABLE IF NOT EXISTS user_application_order (
        user_type VARCHAR(20) NOT NULL
          CHECK (user_type IN ('super_admin', 'staff')),
        user_id BIGINT NOT NULL,
        application_id BIGINT NOT NULL
          REFERENCES applications(id) ON DELETE CASCADE,
        sort_order INTEGER NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_type, user_id, application_id)
      );

      CREATE INDEX IF NOT EXISTS idx_user_application_order_user
      ON user_application_order(user_type, user_id);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_staff_department
      ON staff(department_id);

      CREATE INDEX IF NOT EXISTS idx_department_applications_department
      ON department_applications(department_id);

      CREATE INDEX IF NOT EXISTS idx_department_applications_application
      ON department_applications(application_id);

      CREATE INDEX IF NOT EXISTS idx_user_applications_user
      ON user_applications(user_id);

      CREATE INDEX IF NOT EXISTS idx_user_applications_application
      ON user_applications(application_id);
  `);

    console.log("All database tables and indexes initialized successfully.");

    // Ensure initial Super Admin exists
    const mobile = normalizeMobile(process.env.SUPER_ADMIN_MOBILE);
    const admin = await SuperAdmin.createSuperAdmin(mobile);

    if (!admin) {
      throw new Error(
        "Configured Super Admin is inactive. Reactivate it manually."
      );
    }

    console.log("Super Admin initialized successfully.");

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error);
    process.exit(1);
  }
}

startServer();