// Single source of truth for staff permissions (backend).
// Permissions are stored as flat booleans: "<resource>.<action>": true|false
const RESOURCES = ["applications", "staff", "departments"];
const ACTIONS = ["read", "create", "update", "delete"];

function allPermissions(value) {
  const perms = {};
  for (const resource of RESOURCES) {
    for (const action of ACTIONS) {
      perms[`${resource}.${action}`] = value;
    }
  }
  return perms;
}

// Always returns all 12 keys as booleans.
// Nothing is granted by default. Create/Update/Delete imply Read for that section.
// Legacy ".manage" keys are dropped.
function normalizePermissions(raw) {
  let source = raw;

  if (typeof source === "string") {
    try {
      source = JSON.parse(source);
    } catch {
      source = {};
    }
  }

  if (Array.isArray(source)) {
    source = Object.fromEntries(source.map((key) => [key, true]));
  }

  const result = allPermissions(false);

  if (source && typeof source === "object") {
    for (const key of Object.keys(result)) {
      result[key] = source[key] === true;
    }
  }

  for (const resource of RESOURCES) {
    const hasWrite = ["create", "update", "delete"].some(
      (action) => result[`${resource}.${action}`]
    );
    if (hasWrite) result[`${resource}.read`] = true;
  }

  return result;
}

// Returns an error message, or null when the payload is valid.
function validatePermissionPayload(permissions) {
  if (!permissions || typeof permissions !== "object" || Array.isArray(permissions)) {
    return "Permissions must be an object.";
  }

  for (const [key, value] of Object.entries(permissions)) {
    const [resource, action, ...rest] = key.split(".");

    if (rest.length || !RESOURCES.includes(resource) || !ACTIONS.includes(action)) {
      return `Invalid permission key: ${key}. Allowed: ${RESOURCES.join(", ")} x ${ACTIONS.join(", ")}.`;
    }

    if (typeof value !== "boolean") {
      return `Permission value must be boolean for ${key}.`;
    }
  }

  return null;
}

module.exports = {
  RESOURCES,
  ACTIONS,
  allPermissions,
  normalizePermissions,
  validatePermissionPayload,
};
