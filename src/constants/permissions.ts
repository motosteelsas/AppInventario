import { UserRole } from "@/types/database";

export type AppPermission =
  | "navigation:admin"
  | "users:view"
  | "users:create"
  | "users:manage"
  | "audit:view"
  | "reports:view"
  | "products:create"
  | "products:edit"
  | "products:delete"
  | "inventory:operate"
  | "inventory:cancel_movement"
  | "returns:operate";

/**
 * Centralized RBAC capability matrix for Moto Steel Inventory.
 * Mirrors PostgreSQL RLS and RPC role checks across UI routes and hooks.
 */
export const ROLE_PERMISSIONS: Record<UserRole, ReadonlySet<AppPermission>> = {
  admin: new Set<AppPermission>([
    "navigation:admin",
    "users:view",
    "users:create",
    "users:manage",
    "audit:view",
    "reports:view",
    "products:create",
    "products:edit",
    "products:delete",
    "inventory:operate",
    "inventory:cancel_movement",
    "returns:operate",
  ]),
  supervisor: new Set<AppPermission>([
    "navigation:admin",
    "users:view",
    "audit:view",
    "reports:view",
    "products:create",
    "products:edit",
    "inventory:operate",
    "returns:operate",
  ]),
  warehouse: new Set<AppPermission>([
    "products:create",
    "products:edit",
    "products:delete",
    "inventory:operate",
    "inventory:cancel_movement",
    "returns:operate",
  ]),
};

export function hasPermission(
  role: UserRole | null | undefined,
  permission: AppPermission
): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}

export function getHomeRouteForRole(role: UserRole | null | undefined): string {
  if (role === "admin") return "/(admin)";
  if (role === "supervisor") return "/(supervisor)";
  return "/products";
}

export function getUnauthorizedRedirectRoute(
  role: UserRole | null | undefined,
  currentGroup: string | undefined
): string | null {
  if (!role || !currentGroup) return null;

  if (role === "warehouse") {
    if (
      currentGroup === "(admin)" ||
      currentGroup === "(supervisor)" ||
      currentGroup === "reports" ||
      currentGroup === "users"
    ) {
      return "/products";
    }
    return null;
  }

  if (currentGroup === "(admin)" && role !== "admin") {
    return "/(supervisor)";
  }

  if (
    currentGroup === "(supervisor)" &&
    role !== "supervisor" &&
    role !== "admin"
  ) {
    return "/products";
  }

  return null;
}
