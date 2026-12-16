# Master Web Dashboard - Backend API Documentation

## Overview
A Node.js/Express + PostgreSQL backend for a master admin dashboard with role-based authentication, department management, and application assignment.

## Architecture
- **Framework**: Express.js v5
- **Database**: PostgreSQL
- **Authentication**: Cookie-based JWT with `master_admin_token`
- **OTP Service**: MSG91 for SMS-based login verification
- **Environment**: `.env` configuration (development `.env`, production `.env.production`)

---

## 📂 Project Structure

```
backend/
├── config/           # Database connection (db.js)
├── controllers/      # Request handlers
│   ├── applicationController.js
│   ├── authController.js
│   ├── departmentController.js
│   └── staffController.js
├── middleware/       # Auth and validation middleware
│   ├── authenticateUser.js
│   ├── applicationAdmin.js
│   ├── superAdminAuth.js
│   └── validateDepartment.js
├── models/         # Database query builders
│   ├── Application.js
│   ├── Staff.js
│   └── SuperAdmin.js
├── routes/         # Express route definitions
│   ├── applicationRoutes.js
│   ├── authRoutes.js
│   ├── departmentRoutes.js
│   └── staffRoutes.js
├── utils/          # Utility modules
│   └── msg91.js         # MSG91 OTP service
└── server.js         # Main entry point
```

---

## 🔐 Authentication System

### Cookie Setup
The `master_admin_token` cookie is set with role-dependent settings:

| Environment | secure | sameSite |
|---|---|---|
| `development` (`NODE_ENV=development`) | `false` | `"lax"` |
| `production` (`NODE_ENV=production`) | `true` | `"none"` |

### Endpoints

| Method | Route | Middleware | Description |
|---|---|---|---|
| `POST` | `/api/auth/send-otp` | `sendOtpLimiter` | Send OTP via MSG91 |
| `POST` | `/api/auth/verify-otp` | `verifyOtpLimiter` | Verify OTP and set session cookie |
| `GET` | `/api/auth/me` | `authenticateUser` | Get current user info |
| `POST` | `/api/auth/logout` | `authenticateUser` | Clear cookie and logout |

### User Roles

- **`super_admin`**: Full access — all routes + manage applications/departments
- **`employee`**: Limited access — view own department's assigned apps, `/me` endpoint

---

## 🌐 API Routes

### Auth Routes (`/api/auth`)
- **`POST /send-otp`** — Send OTP to mobile number
- **`POST /verify-otp`** — Verify OTP, return user data, set cookie
- **`GET /me`** — Requires auth; returns `req.user` / `req.admin`
- **`POST /logout`** — Clear `master_admin_token` cookie

### Application Routes (`/api/apps`)
| Method | Route | Middleware | Description |
|---|---|---|---|
| `GET /my` | `/my` | `authenticateUser` | View apps assigned to user's department |
| `GET /` | `/` | `superAdminAuth`, `requireApplicationAdmin` | List all applications (super admin only) |
| `GET /departments` | `/departments` | `superAdminAuth` | List all departments with assignments |
| `POST /` | `/` | `superAdminAuth`, `requireApplicationAdmin` | Create new application |
| `PUT /:id` | `/:id` | `superAdminAuth`, `requireApplicationAdmin` | Update application |
| `PATCH /:id/status` | `/:id/status` | `superAdminAuth` | Toggle application `is_active` |
| `DELETE /:id` | `/:id` | `superAdminAuth`, `requireApplicationAdmin` | Delete application |
| `PUT /:id/departments` | `/:id/departments` | `superAdminAuth` | Assign application to departments |

### Department Routes (`/api/departments`)
| Method | Route | Middleware | Description |
|---|---|---|---|
| `GET /` | `/` | `authenticateUser` | List all departments |
| `GET /active` | `/active` | `authenticateUser` | List active departments only |
| `POST /` | `/` | `superAdminAuth` | Create new department |
| `PUT /:id` | `/:id` | `superAdminAuth` | Update department |
| `PATCH /:id/status` | `/:id/status` | `superAdminAuth` | Toggle department `is_active` |
| `DELETE /:id` | `/:id` | `superAdminAuth` | Delete department (fails if active employees or assigned apps) |

### Staff Routes (`/api/staff`)
| Method | Route | Middleware | Description |
|---|---|---|---|
| `GET /` | `/` | `superAdminAuth` | List all staff |
| `POST /` | `/` | `superAdminAuth` | Create new staff member |
| `PATCH /:id/department` | `/:id/department` | `superAdminAuth` | Reassign employee to department |
| `PATCH /:id/status` | `/:id/status` | `superAdminAuth` | Toggle employee `is_active` |
| `PUT /:id` | `/:id` | `superAdminAuth` | Update staff profile |
| `DELETE /:id` | `/:id` | `superAdminAuth` | Delete staff member |

---

## 🗄️ Database Models

### Application Model (`models/Application.js`)

| Method | Description |
|---|---|
| `getAll()` | Get all applications (active + inactive) |
| `getActive()` | Get only active applications |
| `getById(id)` | Get application by ID |
| `create(data, createdBy)` | Create new application |
| `update(id, data)` | Update application (validates slug format, URL protocol) |
| `setStatus(id, isActive)` | Toggle `is_active` |
| `delete(id)` | Delete application |
| `getByDepartment(departmentId)` | Get apps assigned to a department |
| `assignDepartments(applicationId, assignments)` | Replace department assignments (uses ON CONFLICT) |
| `getDepartments(applicationId)` | Get all departments assigned to an application |
| `getAllDepartments()` | Get all active departments |
| `getAllDepartmentIds()` | Get all department IDs (including inactive) |

### Staff Model (`models/Staff.js`)

| Method | Description |
|---|---|
| `findActiveByMobile(mobile)` | Find active staff by mobile |
| `findById(id)` | Find staff by ID |
| `create({full_name, mobile, email, department_id, role})` | Create new staff |
| `getAll()` | Get all staff |
| `updateDepartment(id, department_id)` | Reassign department |
| `setStatus(id, is_active)` | Toggle staff status |
| `remove(id)` | Delete staff |
| `update(id, data)` | Update staff profile |

### SuperAdmin Model (`models/SuperAdmin.js`)

| Method | Description |
|---|---|
| `createTable()` | Create super_admins table |
| `findActiveByMobile(mobile)` | Find active super admin |
| `findById(id)` | Find super admin by ID |
| `createSuperAdmin(mobile)` | Create or find existing super admin |

---

## 🛡️ Middleware

### `superAdminAuth.js`
- Validates `master_admin_token` cookie
- Verifies role is `super_admin`
- Confirms account is active in PostgreSQL
- Sets `req.admin` with permissions: `["applications.manage", "departments.manage"]`

### `authenticateUser.js`
- Validates `master_admin_token` cookie
- Supports **both** `super_admin` and `employee` roles
- Sets `req.user` and `req.admin` (for backward compatibility)
- Looks up account from either `SuperAdmin` or `Staff` model

### `requireApplicationAdmin.js`
- Checks `req.admin.role === "super_admin"` OR `req.admin.permissions.includes("applications.manage")`
- Allows employees with application management permission to access app admin routes

---

## 📦 Environment Configuration

### `.env` (Development)
```env
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173,http://localhost:5176,http://localhost:5177,http://localhost:5180,http://localhost:5178
DATABASE_URL=postgresql://postgres:1004@localhost:5432/master_web_dashboard

MSG91_AUTH_KEY=457540Ao66m4bo685e07f4P1
MSG91_TEMPLATE_ID=685fcde0d6fc0559a62ce892
SUPER_ADMIN_MOBILE=919275245442
JWT_SECRET=c24b7d86adfa1606ea20e75c8c093965ff66ecfa02dcb817a52c57a83a6c463ab91d08a640499acc29ba6e9d0a2e455102504614dbe10f8c49d40d34711455f0
```

### `.env.production` (Template)
```env
# Production Configuration for masterdashboard.dilsetrader.in
NODE_ENV=production
PORT=5000
FRONTEND_URL=https://masterdashboard.dilsetrader.in
DATABASE_URL=postgresql://postgres:1004@localhost:5432/master_web_dashboard

MSG91_AUTH_KEY=457540Ao66m4bo685e07f4P1
MSG91_TEMPLATE_ID=685fcde0d6fc0559a62ce892
SUPER_ADMIN_MOBILE=919275245442
JWT_SECRET=c24b7d86adfa1606ea20e75c8c093965ff66ecfa02dcb817a52c57a83a6c463ab91d08a640499acc29ba6e9d0a2e455102504614dbe10f8c49d40d34711455f0
```

**Critical**: In production, the backend must be restarted with `NODE_ENV=production` so cookies use `secure: true` and `sameSite: "none"` for cross-origin HTTPS.

---

## ⚠️ Known Issues & Fixes

1. **"Unable to assign application to departments" 500 error**
   - **Root cause**: Missing UNIQUE constraint on `department_applications(department_id, application_id)`
   - **Fix**: Added `UNIQUE (department_id, application_id)` in `server.js` migration + `CREATE UNIQUE INDEX uq_department_applications_dept_app`
   - **Fix**: Added `ON CONFLICT (department_id, application_id) DO UPDATE SET sort_order` in `Application.assignDepartments()`

2. **"Inactive department validation 400"**
   - **Root cause**: Validation only checked active departments
   - **Fix**: `Application.getAllDepartmentIds()` now returns ALL department IDs (not just active)

3. **Production authentication fails**
   - **Root cause**: `NODE_ENV` not set to `production` on prod server
   - **Fix**: Set `NODE_ENV=production`, `FRONTEND_URL=https://masterdashboard.dilsetrader.in`, restart backend

4. **Application slug validation**
   - Must match `/^[a-z0-9]+(?:-[a-z0-9]+)*$/` (lowercase, numbers, hyphens only)
   - Must be unique in the `applications` table

---

## 🔄 Data Flow

### Login Flow
```
1. POST /api/auth/send-otp { mobile }
   → MSG91 sends OTP via SMS
   
2. POST /api/auth/verify-otp { mobile, otp }
   → MSG91 verifies OTP
   → findLoginAccount(mobile) → finds SuperAdmin or Staff
   → setSession(res, account, role) → sets master_admin_token cookie
   → Returns user data with role
```

### Logout Flow
```
1. POST /api/auth/logout
   → res.clearCookie("master_admin_token", { secure, sameSite })
   → Returns success
```

### Assign Application to Departments Flow
```
1. PUT /api/apps/:id/departments
   → superAdminAuth middleware verifies role
   → Validate application exists via Application.getById()
   → Validate department IDs via Application.getAllDepartmentIds()
   → Application.assignDepartments() with ON CONFLICT clause
   → Returns updated department assignments
```

---

## 📝 Notes & Conventions

- **All responses** use JSON with `{ success, message, ... }` format
- **Error codes**: 400 (bad request), 401 (unauthenticated), 403 (unauthorized), 404 (not found), 409 (conflict), 500 (server error)
- **CORS**: `credentials: true`, origin matched against `FRONTEND_URL` env var
- **JWT**: Signed with `JWT_SECRET`, expires in 1 day
- **Slug format**: lowercase letters, numbers, hyphens only (e.g., `my-app`, `dashboard`)
- **ON CONFLICT**: All department assignments use `ON CONFLICT (department_id, application_id) DO UPDATE SET sort_order` for idempotent upserts
- **Staff mobile**: Normalized to E.164 format (e.g., `919275245442` from `9275245442`)