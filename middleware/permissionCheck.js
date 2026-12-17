function requirePermission(permissionKey) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    // Super admin always has all permissions
    if (req.user.role === "super_admin") {
      return next();
    }

    // Check if user has the required permission
    const userPermissions = req.user.permissions || {};
    const hasPermission = userPermissions[permissionKey] === true;

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: `You do not have permission to ${permissionKey}.`,
      });
    }

    next();
  };
}

// Convenience functions for common permission checks
module.exports = requirePermission;
module.exports.canRead = (resource) => requirePermission(`${resource}.read`);
module.exports.canCreate = (resource) => requirePermission(`${resource}.create`);
module.exports.canUpdate = (resource) => requirePermission(`${resource}.update`);
module.exports.canDelete = (resource) => requirePermission(`${resource}.delete`);
module.exports.canManage = (resource) => requirePermission(`${resource}.manage`);