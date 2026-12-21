const express = require("express");
const router = express.Router();

const authenticateUser = require("../middleware/authenticateUser");
const superAdminAuth = require("../middleware/superAdminAuth");
const { canRead, canCreate, canUpdate, canDelete } = require("../middleware/permissionCheck");
const controller = require("../controllers/staffController");

// Minimal department list (id, name, slug) for the Add/Edit Employee form.
// Allowed for anyone who can create or update staff, even without Departments read.
const canPickDepartment = (req, res, next) => {
  const perms = req.user?.permissions || {};
  if (
    req.user?.role === "super_admin" ||
    perms["staff.create"] === true ||
    perms["staff.update"] === true
  ) {
    return next();
  }
  return res.status(403).json({
    success: false,
    message: "You do not have permission to create or update staff.",
  });
};

router.get("/departments", authenticateUser, canPickDepartment, controller.getDepartmentOptions);

// All authenticated users with appropriate permissions
router.get("/", authenticateUser, canRead("staff"), controller.getStaff);
router.post("/", authenticateUser, canCreate("staff"), controller.createStaff);
router.put("/:id", authenticateUser, canUpdate("staff"), controller.updateStaff);
router.patch("/:id/department", authenticateUser, canUpdate("staff"), controller.updateDepartment);
router.patch("/:id/status", authenticateUser, canUpdate("staff"), controller.updateStatus);
router.put("/:id/status", authenticateUser, canUpdate("staff"), controller.updateStatus);
router.delete("/:id", authenticateUser, canDelete("staff"), controller.deleteStaff);
// Only the Super Admin can assign permissions.
router.patch("/:id/permissions", superAdminAuth, controller.updatePermissions);

module.exports = router;