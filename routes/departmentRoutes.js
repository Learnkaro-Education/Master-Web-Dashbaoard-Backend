const express = require("express");
const router = express.Router();

const superAdminAuth = require("../middleware/superAdminAuth");
const authenticateUser = require("../middleware/authenticateUser");
const controller = require("../controllers/departmentController");

// Allow all authenticated users (super_admin and employee) to read departments
router.get("/", authenticateUser, controller.getDepartments);
router.get("/active", authenticateUser, controller.getActiveDepartments);

// Write operations require super_admin
router.use(superAdminAuth);
router.post("/", controller.createDepartment);
router.put("/:id", controller.updateDepartment);
router.patch("/:id/status", controller.updateDepartmentStatus);
router.delete("/:id", controller.deleteDepartment);

module.exports = router;