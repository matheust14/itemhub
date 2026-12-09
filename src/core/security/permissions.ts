export const APP_ROLES = ["VIEWER", "USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"] as const;

export type AppRole = (typeof APP_ROLES)[number];

export const PERMISSION_ACTIONS = [
  "view",
  "create",
  "edit",
  "delete",
  "manageTaxonomy",
  "restoreBackup",
  "approveUsers",
  "viewAudit",
  "managePermissions",
  "manageAdmins",
  "clearAudit",
  "removeUsers",
  "deleteMovements",
] as const;

export type PermissionAction = (typeof PERMISSION_ACTIONS)[number];

const permissions: Record<AppRole, ReadonlySet<PermissionAction>> = {
  VIEWER: new Set(["view"]),
  USER: new Set(["view", "create", "edit"]),
  MODERATOR: new Set(["view", "create", "edit", "delete", "manageTaxonomy", "restoreBackup"]),
  ADMIN: new Set([
    "view",
    "create",
    "edit",
    "delete",
    "manageTaxonomy",
    "restoreBackup",
    "approveUsers",
    "viewAudit",
    "managePermissions",
    "deleteMovements",
  ]),
  SUPER_ADMIN: new Set([
    "view",
    "create",
    "edit",
    "delete",
    "manageTaxonomy",
    "restoreBackup",
    "approveUsers",
    "viewAudit",
    "managePermissions",
    "manageAdmins",
    "removeUsers",
    "clearAudit",
    "deleteMovements",
  ]),
};

export function isAppRole(role: unknown): role is AppRole {
  return typeof role === "string" && APP_ROLES.includes(role.toUpperCase() as AppRole);
}

export function normalizeRole(role: unknown): AppRole {
  return isAppRole(role) ? (role.toUpperCase() as AppRole) : "VIEWER";
}

export function can(role: unknown, action: PermissionAction): boolean {
  return permissions[normalizeRole(role)].has(action);
}
