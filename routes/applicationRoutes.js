const express = require("express");
const router = express.Router();

const superAdminAuth = require("../middleware/superAdminAuth");
const authenticateUser = require("../middleware/authenticateUser");
const { canRead, canCreate, canUpdate, canDelete } = require("../middleware/permissionCheck");
const controller = require("../controllers/applicationController");

// All logged-in users can view their department's assigned apps.
router.get("/my", authenticateUser, controller.getMyApplications);

// Super Admin / authorized app admin routes with granular permissions
router.get("/", authenticateUser, canRead("applications"), controller.getAllApplications);
// Department list requires Departments read.
router.get("/departments", authenticateUser, canRead("departments"), controller.getDepartments);

router.post("/", authenticateUser, canCreate("applications"), controller.createApplication);
router.put("/:id", authenticateUser, canUpdate("applications"), controller.updateApplication);

router.patch("/:id/status", authenticateUser, canUpdate("applications"), controller.updateApplicationStatus);
router.put("/:id/status", authenticateUser, canUpdate("applications"), controller.updateApplicationStatus);
router.delete("/:id", authenticateUser, canDelete("applications"), controller.deleteApplication);

router.put("/:id/departments", authenticateUser, canUpdate("applications"), controller.assignDepartments);

module.exports = router;
