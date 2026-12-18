import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { History } from "lucide-react-native";
import { formatColombiaDate } from "@/utils/dateFormat";
import { getMovementTypeLabel } from "@/constants/movementTypes";

interface UserMovementsHistoryCardProps {
  movements: any[];
}

/** Displays the list of inventory movements executed by the selected user. */
export function UserMovementsHistoryCard({
  movements,
}: UserMovementsHistoryCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-8">
      <View className="flex-row items-center mb-4">
        <History size={18} color="#121212" />
        <Text className="text-base font-bold text-brand-black ml-2">
          Movimientos Realizados ({movements.length})
        </Text>
      </View>

      {movements.length === 0 ? (
        <Text className="text-brand-gray text-xs text-center py-4">
          Este usuario no ha registrado movimientos de inventario.
        </Text>
      ) : (
        movements.map((m) => (
          <TouchableOpacity
            key={m.id}
            onPress={() => router.push(`/movements/${m.id}`)}
            className="py-2.5 border-b border-gray-100 last:border-b-0 flex-row items-center justify-between"
          >
            <View>
              <Text className="text-brand-black font-semibold text-xs uppercase">
                #{m.movement_number} •{" "}
                {getMovementTypeLabel(m.movement_type)}
              </Text>
              <Text className="text-brand-gray text-[10px]">
                {formatColombiaDate(m.created_at)}
              </Text>
            </View>
            <Text className="text-brand-red font-bold text-xs">
              Ver detalle ›
            </Text>
          </TouchableOpacity>
        ))
      )}
    </View>
  );
}
