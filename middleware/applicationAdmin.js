module.exports = function requireApplicationAdmin(req, res, next) {
  if (!req.admin) {
    return res.status(401).json({
      success: false,
      message: "Authentication required.",
    });
  }

  const allowed =
    req.admin.role === "super_admin" ||
    req.admin.permissions?.["applications.update"] === true;

  if (!allowed) {
    return res.status(403).json({
      success: false,
      message: "You do not have permission to manage applications.",
    });
  }

  next();
};
