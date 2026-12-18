import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Calendar, ChevronRight } from "lucide-react-native";
import { InventoryMovementListItem } from "@/features/inventory/services/inventoryService";
import { MovementTypeBadge } from "@/features/inventory/components/MovementTypeBadge";
import { formatColombiaDate } from "@/utils/dateFormat";
import { formatCopCurrency } from "@/utils/currencyFormat";

interface MovementListCardProps {
  item: InventoryMovementListItem;
}

/** Card item displaying movement summary, status badge, operator, and cost. */
export function MovementListCard({ item }: MovementListCardProps) {
  return (
    <TouchableOpacity
      onPress={() => router.push(`/movements/${item.id}`)}
      className={`bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50 ${
        item.status === "cancelled" ? "opacity-75 border-red-200" : ""
      }`}
    >
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center gap-2 flex-wrap">
          <Text className="text-base font-black text-brand-black">
            #{item.movement_number}
          </Text>
          <MovementTypeBadge type={item.movement_type} compact />
          {item.status === "cancelled" && (
            <View className="bg-red-100 px-2 py-0.5 rounded-md">
              <Text className="text-red-800 text-[10px] font-black uppercase">
                Anulado
              </Text>
            </View>
          )}
        </View>
        <ChevronRight size={18} color="#9CA3AF" />
      </View>

      <View className="flex-row items-center justify-between my-1">
        <Text className="text-brand-gray text-xs">
          Responsable:{" "}
          <Text className="font-semibold text-brand-black">
            {item.user_name}
          </Text>
        </Text>
        <Text className="text-brand-gray text-xs">
          Artículos:{" "}
          <Text className="font-semibold text-brand-black">
            {item.total_items}
          </Text>
        </Text>
      </View>

      {item.reference ? (
        <Text className="text-brand-gray text-xs italic mb-1" numberOfLines={1}>
          Ref: {item.reference}
        </Text>
      ) : null}

      <View className="flex-row items-center justify-between pt-2.5 border-t border-gray-100 mt-1">
        <View className="flex-row items-center">
          <Calendar size={13} color="#9CA3AF" />
          <Text className="text-brand-gray text-[11px] ml-1">
            {formatColombiaDate(item.created_at)}
          </Text>
        </View>
        <Text className="text-brand-black font-bold text-xs">
          Total: {formatCopCurrency(item.total_movement_cost)}
        </Text>
      </View>
    </TouchableOpacity>
  );
}
