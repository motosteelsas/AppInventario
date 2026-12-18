import React from "react";
import { Text, View } from "react-native";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
} from "lucide-react-native";
import { MovementType } from "@/types/database";
import { MOVEMENT_TYPE_META } from "@/constants/movementTypes";

const MOVEMENT_TYPE_ICONS: Record<MovementType, typeof ArrowDownLeft> = {
  receipt: ArrowDownLeft,
  issue: ArrowUpRight,
  adjustment_in: ArrowLeftRight,
  adjustment_out: ArrowLeftRight,
};

interface MovementTypeBadgeProps {
  type: MovementType;
  compact?: boolean;
}

/** Pill badge displaying the movement category with icon and semantic color. */
export function MovementTypeBadge({
  type,
  compact = false,
}: MovementTypeBadgeProps) {
  const meta = MOVEMENT_TYPE_META[type];
  const Icon = MOVEMENT_TYPE_ICONS[type];

  return (
    <View
      className={`flex-row items-center border rounded-lg ${
        compact ? "px-2.5 py-1" : "px-3 py-1"
      } ${meta.badgeContainerClass}`}
    >
      <Icon size={compact ? 13 : 14} color={meta.iconColor} />
      <Text
        className={`font-bold uppercase ml-1 ${
          compact ? "text-[10px]" : "text-xs"
        } ${meta.badgeTextClass}`}
      >
        {compact ? meta.shortLabel : meta.fullLabel}
      </Text>
    </View>
  );
}
