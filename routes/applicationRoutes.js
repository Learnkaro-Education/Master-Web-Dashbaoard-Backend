const express = require("express");
const router = express.Router();

const superAdminAuth = require("../middleware/superAdminAuth");
const authenticateUser = require("../middleware/authenticateUser");
const { canRead, canCreate, canUpdate, canDelete, canManage } = require("../middleware/permissionCheck");
const controller = require("../controllers/applicationController");

// All logged-in users can view their department's assigned apps.
router.get("/my", authenticateUser, canRead("applications"), controller.getMyApplications);

// Super Admin / authorized app admin routes with granular permissions
router.get("/", authenticateUser, canRead("applications"), controller.getAllApplications);
router.get("/departments", authenticateUser, canRead("applications"), controller.getDepartments);

router.post("/", authenticateUser, canCreate("applications"), controller.createApplication);
router.put("/:id", authenticateUser, canUpdate("applications"), controller.updateApplication);

router.patch("/:id/status", authenticateUser, canUpdate("applications"), controller.updateApplicationStatus);
router.delete("/:id", authenticateUser, canDelete("applications"), controller.deleteApplication);

router.put("/:id/departments", authenticateUser, canManage("applications"), controller.assignDepartments);

module.exports = router;
