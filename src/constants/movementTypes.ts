import { MovementType } from "@/types/database";

export interface MovementTypeMeta {
  shortLabel: string;
  fullLabel: string;
  badgeContainerClass: string;
  badgeTextClass: string;
  historyBgClass: string;
  historyTextClass: string;
  iconColor: string;
}

/** Single source of truth for movement type labels and semantic styling across UI and PDFs. */
export const MOVEMENT_TYPE_META: Record<MovementType, MovementTypeMeta> = {
  receipt: {
    shortLabel: "Entrada",
    fullLabel: "Entrada",
    badgeContainerClass: "bg-emerald-50 border-emerald-200",
    badgeTextClass: "text-emerald-700",
    historyBgClass: "bg-emerald-50",
    historyTextClass: "text-emerald-700",
    iconColor: "#059669",
  },
  issue: {
    shortLabel: "Salida",
    fullLabel: "Salida",
    badgeContainerClass: "bg-red-50 border-red-200",
    badgeTextClass: "text-red-700",
    historyBgClass: "bg-red-50",
    historyTextClass: "text-red-700",
    iconColor: "#DC2626",
  },
  adjustment_in: {
    shortLabel: "Ajuste (+)",
    fullLabel: "Ajuste Positivo (+)",
    badgeContainerClass: "bg-blue-50 border-blue-200",
    badgeTextClass: "text-blue-700",
    historyBgClass: "bg-blue-50",
    historyTextClass: "text-blue-700",
    iconColor: "#2563EB",
  },
  adjustment_out: {
    shortLabel: "Ajuste (-)",
    fullLabel: "Ajuste Negativo (-)",
    badgeContainerClass: "bg-amber-50 border-amber-200",
    badgeTextClass: "text-amber-700",
    historyBgClass: "bg-amber-50",
    historyTextClass: "text-amber-800",
    iconColor: "#D97706",
  },
};

export function getMovementTypeLabel(
  type: string,
  variant: "short" | "full" = "short"
): string {
  const meta = MOVEMENT_TYPE_META[type as MovementType];
  if (!meta) return type;
  return variant === "full" ? meta.fullLabel : meta.shortLabel;
}
