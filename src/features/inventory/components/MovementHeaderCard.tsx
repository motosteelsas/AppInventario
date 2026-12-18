import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import {
  Ban,
  Calendar,
  ExternalLink,
  ShieldCheck,
  User,
} from "lucide-react-native";
import { FullMovementDetail } from "@/features/inventory/services/inventoryService";
import { MovementTypeBadge } from "@/features/inventory/components/MovementTypeBadge";
import { formatColombiaDate } from "@/utils/dateFormat";

interface MovementHeaderCardProps {
  movement: FullMovementDetail;
}

/** Displays movement number, status/immutability banner, timestamp, operator, and warehouse metadata. */
export function MovementHeaderCard({ movement }: MovementHeaderCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <View className="flex-row items-center justify-between mb-3 flex-wrap gap-2">
        <View className="flex-row items-center gap-2">
          <Text className="text-2xl font-black text-brand-black">
            Movimiento #{movement.movement_number}
          </Text>
          {movement.status === "cancelled" && (
            <View className="bg-red-100 border border-red-300 px-2.5 py-1 rounded-lg">
              <Text className="text-red-800 font-black text-[11px] uppercase">
                Anulado
              </Text>
            </View>
          )}
        </View>
        <MovementTypeBadge type={movement.movement_type} />
      </View>

      {movement.status === "cancelled" ? (
        <View className="bg-red-50 border border-red-200 p-3.5 rounded-xl mb-3">
          <View className="flex-row items-center mb-1">
            <Ban size={15} color="#DC2626" />
            <Text className="text-red-800 text-xs font-black ml-1.5 uppercase">
              Movimiento Anulado
            </Text>
          </View>
          {movement.cancellation_reason ? (
            <Text className="text-red-700 text-xs mt-1">
              Motivo:{" "}
              <Text className="font-semibold">
                {movement.cancellation_reason}
              </Text>
            </Text>
          ) : null}
          {movement.cancelled_by_name || movement.cancelled_at ? (
            <Text className="text-red-700 text-[11px] mt-1">
              {movement.cancelled_by_name
                ? `Por: ${movement.cancelled_by_name}`
                : ""}
              {movement.cancelled_at
                ? ` • ${formatColombiaDate(movement.cancelled_at, { withSeconds: true })}`
                : ""}
            </Text>
          ) : null}
          {movement.related_movement_id ? (
            <TouchableOpacity
              onPress={() =>
                router.push(`/movements/${movement.related_movement_id}`)
              }
              className="flex-row items-center mt-2 self-start bg-white border border-red-200 px-3 py-1.5 rounded-lg"
            >
              <ExternalLink size={12} color="#B91C1C" />
              <Text className="text-red-700 font-bold text-xs ml-1.5">
                Ver Contramovimiento
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <View className="flex-row items-center justify-between bg-gray-50 p-2.5 rounded-xl mb-3 border border-gray-100 flex-wrap gap-2">
          <View className="flex-row items-center">
            <ShieldCheck size={16} color="#16A34A" />
            <Text className="text-gray-700 text-xs ml-2 font-medium">
              Registro inmutable confirmado por el motor PostgreSQL.
            </Text>
          </View>
          {movement.related_movement_id ? (
            <TouchableOpacity
              onPress={() =>
                router.push(`/movements/${movement.related_movement_id}`)
              }
              className="flex-row items-center bg-white border border-gray-200 px-2.5 py-1 rounded-lg"
            >
              <ExternalLink size={12} color="#121212" />
              <Text className="text-brand-black font-bold text-[11px] ml-1">
                Ver movimiento vinculado
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      <View className="gap-2 pt-2 border-t border-gray-100">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <Calendar size={14} color="#6B7280" />
            <Text className="text-brand-gray text-xs ml-1.5">
              Fecha y Hora:
            </Text>
          </View>
          <Text className="text-brand-black font-semibold text-xs">
            {formatColombiaDate(movement.created_at, { withSeconds: true })}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <User size={14} color="#6B7280" />
            <Text className="text-brand-gray text-xs ml-1.5">Responsable:</Text>
          </View>
          <Text className="text-brand-black font-semibold text-xs">
            {movement.user_name}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-brand-gray text-xs">Bodega:</Text>
          <Text className="text-brand-black font-semibold text-xs">
            {movement.warehouse_name}
          </Text>
        </View>

        {movement.reference ? (
          <View className="flex-row items-center justify-between">
            <Text className="text-brand-gray text-xs">Referencia:</Text>
            <Text className="text-brand-black font-semibold text-xs">
              {movement.reference}
            </Text>
          </View>
        ) : null}

        {movement.notes ? (
          <View className="mt-1 pt-2 border-t border-gray-100">
            <Text className="text-brand-gray text-[11px] font-bold uppercase mb-0.5">
              Observaciones / Justificación:
            </Text>
            <Text className="text-brand-black text-xs italic">
              {movement.notes}
            </Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}
