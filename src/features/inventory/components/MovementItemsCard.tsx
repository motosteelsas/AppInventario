import React from "react";
import { Text, View } from "react-native";
import { FullMovementDetail } from "@/features/inventory/services/inventoryService";
import { formatCopCurrency } from "@/utils/currencyFormat";

interface MovementItemsCardProps {
  items: FullMovementDetail["items"];
  grandTotal: number;
}

/** Displays itemized quantities, unit costs, and total cost for a movement. */
export function MovementItemsCard({
  items,
  grandTotal,
}: MovementItemsCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-6">
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-base font-black text-brand-black">
          Productos ({items.length})
        </Text>
        <Text className="text-xs font-bold text-brand-black">
          Total: {formatCopCurrency(grandTotal)}
        </Text>
      </View>

      {items.map((item, index) => (
        <View
          key={item.id}
          className="py-3 border-b border-gray-100 last:border-b-0"
        >
          <View className="flex-row items-center justify-between">
            <Text className="text-brand-black font-bold text-sm flex-1 mr-2">
              {index + 1}. {item.product_name}
            </Text>
            <Text className="text-brand-black font-black text-sm">
              {formatCopCurrency(item.total_cost)}
            </Text>
          </View>
          <View className="flex-row items-center justify-between mt-1">
            <Text className="text-brand-gray text-xs">
              Cantidad:{" "}
              <Text className="font-semibold text-brand-black">
                {Math.round(Number(item.quantity)).toLocaleString("es-CO")}
              </Text>
            </Text>
            <Text className="text-brand-gray text-xs">
              Costo Unitario:{" "}
              <Text className="font-semibold text-brand-black">
                {formatCopCurrency(item.unit_cost)}
              </Text>
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}
