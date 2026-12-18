import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRightLeft,
  ArrowUpRight,
} from "lucide-react-native";
import { ExtendedMovementMode } from "@/features/inventory/hooks/useNewMovementForm";
import { getMovementTypeLabel } from "@/constants/movementTypes";

interface MovementModeSelectorProps {
  movementType: ExtendedMovementMode;
  onSelect: (mode: ExtendedMovementMode) => void;
}

const MOVEMENT_MODES: Array<{
  mode: ExtendedMovementMode;
  label: string;
  activeBg: string;
  Icon: typeof ArrowDownLeft;
}> = [
  { mode: "receipt", label: getMovementTypeLabel("receipt"), activeBg: "bg-brand-black", Icon: ArrowDownLeft },
  { mode: "issue", label: getMovementTypeLabel("issue"), activeBg: "bg-brand-black", Icon: ArrowUpRight },
  { mode: "adjustment_in", label: getMovementTypeLabel("adjustment_in"), activeBg: "bg-brand-black", Icon: ArrowLeftRight },
  { mode: "adjustment_out", label: getMovementTypeLabel("adjustment_out"), activeBg: "bg-brand-black", Icon: ArrowLeftRight },
  { mode: "transfer", label: "Traslado", activeBg: "bg-blue-700", Icon: ArrowRightLeft },
];

/**
 * Selector horizontal de tipo de movimiento operativo o traslado entre bodegas.
 */
export function MovementModeSelector({
  movementType,
  onSelect,
}: MovementModeSelectorProps) {
  return (
    <View className="flex-row flex-wrap gap-2 mb-4">
      {MOVEMENT_MODES.map(({ mode, label, activeBg, Icon }) => {
        const isActive = movementType === mode;
        return (
          <TouchableOpacity
            key={mode}
            onPress={() => onSelect(mode)}
            className={`px-3 py-2 rounded-xl flex-row items-center ${
              isActive ? activeBg : "bg-gray-100"
            }`}
          >
            <Icon size={14} color={isActive ? "#FFFFFF" : "#121212"} />
            <Text
              className={`text-xs font-bold ml-1.5 ${
                isActive ? "text-white" : "text-brand-black"
              }`}
            >
              {label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
