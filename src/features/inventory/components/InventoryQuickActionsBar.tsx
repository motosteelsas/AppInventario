import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowRightLeft,
  ArrowUpRight,
} from "lucide-react-native";

const QUICK_ACTIONS = [
  {
    type: "receipt",
    label: "Entrada",
    bgClass: "bg-emerald-700",
    minWidthClass: "min-w-[75px]",
    Icon: ArrowDownLeft,
  },
  {
    type: "issue",
    label: "Salida",
    bgClass: "bg-brand-gold",
    minWidthClass: "min-w-[75px]",
    Icon: ArrowUpRight,
  },
  {
    type: "adjustment_in",
    label: "Ajuste",
    bgClass: "bg-brand-black",
    minWidthClass: "min-w-[75px]",
    Icon: ArrowLeftRight,
  },
  {
    type: "transfer",
    label: "Traslado",
    bgClass: "bg-blue-700",
    minWidthClass: "min-w-[85px]",
    Icon: ArrowRightLeft,
  },
];

/** Quick-action movement shortcut buttons (Entrada, Salida, Ajuste, Traslado). */
export function InventoryQuickActionsBar() {
  return (
    <View className="flex-row flex-wrap gap-2 mb-4">
      {QUICK_ACTIONS.map(({ type, label, bgClass, minWidthClass, Icon }) => (
        <TouchableOpacity
          key={type}
          onPress={() =>
            router.push(`/inventory/movement-new?type=${type}` as any)
          }
          className={`flex-1 ${minWidthClass} ${bgClass} py-3 rounded-xl flex-row items-center justify-center shadow-sm`}
        >
          <Icon size={16} color="#FFFFFF" />
          <Text className="text-white font-bold text-xs ml-1.5">{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}
