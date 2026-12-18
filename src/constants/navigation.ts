import {
  ArrowRightLeft,
  Boxes,
  FileText,
  Package,
  RotateCcw,
  Users,
} from "lucide-react-native";
import { UserRole } from "@/types/database";
import { getHomeRouteForRole, hasPermission } from "@/constants/permissions";

export interface NavItemConfig {
  segment: string;
  route: string;
  webLabel: string;
  mobileLabel: string;
  mobileModalLabel?: string;
  Icon: typeof Package;
  adminOnly?: boolean;
}

export const ROLE_DISPLAY_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  supervisor: "Supervisor",
  warehouse: "Bodega",
};

/** Operational and management navigation items shared across WebHeader and MobileNavBar. */
export const APP_NAV_ITEMS: NavItemConfig[] = [
  {
    segment: "products",
    route: "/products",
    webLabel: "Productos",
    mobileLabel: "Productos",
    Icon: Package,
  },
  {
    segment: "movements",
    route: "/movements",
    webLabel: "Movimientos",
    mobileLabel: "Kardex",
    Icon: ArrowRightLeft,
  },
  {
    segment: "inventory",
    route: "/inventory",
    webLabel: "Stock",
    mobileLabel: "Stock",
    Icon: Boxes,
  },
  {
    segment: "returns",
    route: "/returns",
    webLabel: "Devoluciones",
    mobileLabel: "Devoluc.",
    Icon: RotateCcw,
  },
  {
    segment: "reports",
    route: "/reports",
    webLabel: "Reportes",
    mobileLabel: "Reportes",
    mobileModalLabel: "Reportes PDF y Valorización",
    Icon: FileText,
    adminOnly: true,
  },
  {
    segment: "users",
    route: "/users",
    webLabel: "Personal",
    mobileLabel: "Personal",
    mobileModalLabel: "Personal y Auditoría",
    Icon: Users,
    adminOnly: true,
  },
];

export function canSeeAdminNavigation(role: UserRole | null): boolean {
  return hasPermission(role, "navigation:admin");
}

export function getDashboardRouteForRole(role: UserRole | null): string {
  return getHomeRouteForRole(role);
}

export function isNavSegmentActive(
  currentSegment: string,
  targetSegment: string
): boolean {
  if (targetSegment === "dashboard") {
    return (
      !currentSegment ||
      currentSegment === "(admin)" ||
      currentSegment === "(supervisor)"
    );
  }
  return currentSegment === targetSegment;
}
