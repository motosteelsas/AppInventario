import React from "react";
import { Text, View } from "react-native";
import { History } from "lucide-react-native";
import { formatColombiaDate } from "@/utils/dateFormat";
import { formatCopCurrency } from "@/utils/currencyFormat";
import { MOVEMENT_TYPE_META } from "@/constants/movementTypes";
import { MovementType } from "@/types/database";

interface ProductMovementsHistoryCardProps {
  movements: any[];
}

/** Historical movement log card scoped to a single product. */
export function ProductMovementsHistoryCard({
  movements,
}: ProductMovementsHistoryCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-8">
      <View className="flex-row items-center mb-4">
        <History size={18} color="#121212" />
        <Text className="text-base font-bold text-brand-black ml-2">
          Movimientos Históricos ({movements.length})
        </Text>
      </View>

      {movements.length === 0 ? (
        <Text className="text-brand-gray text-xs text-center py-4">
          Este producto aún no cuenta con movimientos registrados.
        </Text>
      ) : (
        movements.map((mov) => {
          const meta = MOVEMENT_TYPE_META[mov.movement_type as MovementType];
          const label = meta?.shortLabel ?? mov.movement_type;
          const bg = meta?.historyBgClass ?? "bg-gray-100";
          const text = meta?.historyTextClass ?? "text-brand-black";
          return (
            <View
              key={mov.movement_id}
              className="py-3 border-b border-gray-100 last:border-b-0"
            >
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center gap-2">
                  <Text className="text-brand-black font-bold text-xs">
                    #{mov.movement_number}
                  </Text>
                  <View className={`px-2 py-0.5 rounded-md ${bg}`}>
                    <Text
                      className={`font-bold text-[11px] uppercase ${text}`}
                    >
                      {label}
                    </Text>
                  </View>
                </View>
                <Text className="text-brand-gray text-[11px]">
                  {formatColombiaDate(mov.created_at)}
                </Text>
              </View>
              <View className="flex-row items-center justify-between mt-1.5">
                <Text className="text-brand-gray text-xs">
                  Cant:{" "}
                  <Text className="font-bold text-brand-black">
                    {Math.round(Number(mov.quantity)).toLocaleString("es-CO")}
                  </Text>{" "}
                  | Unit: {formatCopCurrency(mov.unit_cost)}
                </Text>
                <Text className="text-brand-black font-bold text-xs">
                  Total: {formatCopCurrency(mov.total_cost)}
                </Text>
              </View>
              {mov.notes ? (
                <Text className="text-brand-gray text-[11px] italic mt-0.5">
                  Justificación: {mov.notes}
                </Text>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );
}
