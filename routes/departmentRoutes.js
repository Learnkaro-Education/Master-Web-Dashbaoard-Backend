const express = require("express");
const router = express.Router();

const superAdminAuth = require("../middleware/superAdminAuth");
const authenticateUser = require("../middleware/authenticateUser");
const { canRead, canCreate, canUpdate, canDelete } = require("../middleware/permissionCheck");
const controller = require("../controllers/departmentController");

// Allow all authenticated users (super_admin and employee) to read departments
router.get("/", authenticateUser, canRead("departments"), controller.getDepartments);
router.get("/active", authenticateUser, canRead("departments"), controller.getActiveDepartments);

// Write operations - check for specific permissions
router.post("/", authenticateUser, canCreate("departments"), controller.createDepartment);
router.put("/:id", authenticateUser, canUpdate("departments"), controller.updateDepartment);
router.patch("/:id/status", authenticateUser, canUpdate("departments"), controller.updateDepartmentStatus);
router.put("/:id/status", authenticateUser, canUpdate("departments"), controller.updateDepartmentStatus);
router.delete("/:id", authenticateUser, canDelete("departments"), controller.deleteDepartment);

module.exports = router;