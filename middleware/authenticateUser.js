const jwt = require("jsonwebtoken");
const SuperAdmin = require("../models/SuperAdmin");
const Staff = require("../models/Staff");
const { allPermissions, normalizePermissions } = require("../utils/permissions");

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

        let account = null;

        if (decoded.role === "super_admin") {
            account = await SuperAdmin.findById(decoded.id);
        } else if (decoded.role === "employee") {
            account = await Staff.findById(decoded.id);
        }

        if (!account) {
            return res.status(401).json({
                success: false,
                message: "Account unavailable or inactive.",
            });
        }

        req.user = {
            id: account.id,
            role: decoded.role,
            full_name: account.full_name || null,
            mobile: account.mobile,
            department_id: account.department_id || null,
            department_name: account.department_name || null,
            permissions:
                decoded.role === "super_admin"
                    ? allPermissions(true)
                    : normalizePermissions(account.permissions),
        };

        // Compatibility for existing controllers using req.admin.
        req.admin = req.user;

        next();
    }
    catch (error) {
        console.error("Authentication error:", error.message);

        return res.status(401).json({
            success: false,
            message: "Session expired. Please login again.",
        });
    }
};