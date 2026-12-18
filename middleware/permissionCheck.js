// Permission middleware. Actions: read, create, update, delete.
// Nothing is granted by default; permissions are normalized so that
// create/update/delete always imply read for the same section.
function requirePermission(permissionKey) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    if (req.user.role === "super_admin") {
      return next();
    }

    const hasPermission = req.user.permissions?.[permissionKey] === true;

    if (!hasPermission) {
      return res.status(403).json({
        success: false,
        message: `You do not have permission to ${permissionKey.replace(".", " ")}.`,
      });
    }

    next();
  };
}

module.exports = requirePermission;
module.exports.canRead = (resource) => requirePermission(`${resource}.read`);
module.exports.canCreate = (resource) => requirePermission(`${resource}.create`);
module.exports.canUpdate = (resource) => requirePermission(`${resource}.update`);
module.exports.canDelete = (resource) => requirePermission(`${resource}.delete`);
