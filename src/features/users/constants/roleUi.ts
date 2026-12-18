import { UserRole } from "@/types/database";

export interface RoleUiMeta {
  role: UserRole;
  label: string;
  activeBgClass: string;
  selectorActiveBgClass: string;
  activeTextClass: string;
  inactiveTextClass: string;
  iconColor: string;
}

/** Shared role presentation metadata for badges and role selectors. */
export const ROLE_UI_OPTIONS: RoleUiMeta[] = [
  {
    role: "admin",
    label: "Admin",
    activeBgClass: "bg-red-50 border-red-200",
    selectorActiveBgClass: "bg-red-50 border-red-500",
    activeTextClass: "text-red-700",
    inactiveTextClass: "text-brand-black",
    iconColor: "#DC2626",
  },
  {
    role: "supervisor",
    label: "Supervisor",
    activeBgClass: "bg-gray-100 border-gray-300",
    selectorActiveBgClass: "bg-gray-100 border-gray-500",
    activeTextClass: "text-brand-black",
    inactiveTextClass: "text-brand-gray",
    iconColor: "#121212",
  },
  {
    role: "warehouse",
    label: "Bodega",
    activeBgClass: "bg-blue-50 border-blue-200",
    selectorActiveBgClass: "bg-blue-50 border-blue-500",
    activeTextClass: "text-blue-700",
    inactiveTextClass: "text-brand-gray",
    iconColor: "#2563EB",
  },
];

export const ROLE_UI_MAP: Record<UserRole, RoleUiMeta> = ROLE_UI_OPTIONS.reduce(
  (acc, item) => {
    acc[item.role] = item;
    return acc;
  },
  {} as Record<UserRole, RoleUiMeta>
);
