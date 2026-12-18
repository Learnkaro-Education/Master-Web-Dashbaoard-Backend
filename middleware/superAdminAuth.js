const jwt = require("jsonwebtoken");
const SuperAdmin = require("../models/SuperAdmin");
const { allPermissions } = require("../utils/permissions");

module.exports = async (req, res, next) => {
  try {
    const token = req.cookies?.master_admin_token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Please login first.",
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded.id || decoded.role !== "super_admin") {
      return res.status(403).json({
        success: false,
        message: "Access denied.",
      });
    }

    // Verify the account is still active in PostgreSQL.
    const admin = await SuperAdmin.findById(decoded.id);

    if (!admin || admin.role !== "super_admin") {
      return res.status(401).json({
        success: false,
        message: "Your account is inactive. Please contact the administrator.",
      });
    }

    req.admin = {
      id: admin.id,
      mobile: admin.mobile,
      role: admin.role,
      permissions: allPermissions(true),
    };

    next();
  } catch (error) {
    console.error("Authentication middleware:", error.message);

    return res.status(401).json({
      success: false,
      message: "Session expired. Please login again.",
    });
  }
};