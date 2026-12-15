const express = require("express");
const router = express.Router();

const superAdminAuth = require("../middleware/superAdminAuth");
const authenticateUser = require("../middleware/authenticateUser");
const requireApplicationAdmin = require("../middleware/applicationAdmin");
const controller = require("../controllers/applicationController");

// All logged-in users can view their department's assigned apps.
router.get("/my", authenticateUser, controller.getMyApplications);

// Everything below this point is Super Admin / authorized app admin only.
router.use(superAdminAuth);
router.use(requireApplicationAdmin);

router.get("/", controller.getAllApplications);
router.get("/departments", controller.getDepartments);

router.post("/", controller.createApplication);
router.put("/:id", controller.updateApplication);

router.patch("/:id/status", controller.updateApplicationStatus);
router.delete("/:id", controller.deleteApplication);

router.put("/:id/departments", controller.assignDepartments);

module.exports = router;
