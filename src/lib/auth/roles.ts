export type Role = "admin" | "investigator" | "viewer";

export const roles: Role[] = ["admin", "investigator", "viewer"];

export const roleLabels: Record<Role, string> = {
  admin: "Administrator",
  investigator: "Investigator",
  viewer: "Viewer",
};

export type Permission =
  | "settings:manage"
  | "users:manage"
  | "audits:upload"
  | "findings:review"
  | "notes:write"
  | "reports:export"
  | "data:view";

const grants: Record<Role, Permission[]> = {
  admin: [
    "settings:manage",
    "users:manage",
    "audits:upload",
    "findings:review",
    "notes:write",
    "reports:export",
    "data:view",
  ],
  investigator: ["audits:upload", "findings:review", "notes:write", "reports:export", "data:view"],
  viewer: ["data:view"],
};

export function can(role: Role, permission: Permission) {
  return grants[role].includes(permission);
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (roles as string[]).includes(value);
}

/** The signed-in user as passed to client components (no secrets). */
export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  initials: string;
  /** True while the user still has a temporary password. */
  mustChangePassword?: boolean;
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? "?").slice(0, 2);
  return letters.toUpperCase();
}

/** "Rina Villanueva" → "R. Villanueva" (used in export logs). */
export function shortName(name: string) {
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0][0]}. ${parts.slice(1).join(" ")}` : name;
}
