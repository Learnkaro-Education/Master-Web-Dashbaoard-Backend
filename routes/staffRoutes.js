const express = require("express");
const router = express.Router();

const authenticateUser = require("../middleware/authenticateUser");
const { canRead, canCreate, canUpdate, canDelete, canManage } = require("../middleware/permissionCheck");
const controller = require("../controllers/staffController");

// All authenticated users with appropriate permissions
router.get("/", authenticateUser, canRead("staff"), controller.getStaff);
router.post("/", authenticateUser, canCreate("staff"), controller.createStaff);
router.put("/:id", authenticateUser, canUpdate("staff"), controller.updateStaff);
router.patch("/:id/department", authenticateUser, canUpdate("staff"), controller.updateDepartment);
router.patch("/:id/status", authenticateUser, canUpdate("staff"), controller.updateStatus);
router.delete("/:id", authenticateUser, canDelete("staff"), controller.deleteStaff);
router.patch("/:id/permissions", authenticateUser, canManage("staff"), controller.updatePermissions);

module.exports = router;