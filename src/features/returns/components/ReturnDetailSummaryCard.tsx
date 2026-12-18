import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { Calendar, Store, User } from "lucide-react-native";
import { ReturnRecord } from "@/features/returns/services/returnService";
import {
  OwnerBadge,
  ReturnStatusBadge,
  getReturnConditionLabel,
} from "@/features/returns/components/ReturnBadges";
import { formatColombiaDate } from "@/utils/dateFormat";

interface ReturnDetailSummaryCardProps {
  returnRecord: ReturnRecord;
}

/** Displays return identifier, owner/status badges, platform, condition, and audit metadata. */
export function ReturnDetailSummaryCard({
  returnRecord,
}: ReturnDetailSummaryCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <View className="flex-row items-center justify-between mb-3 gap-2 flex-wrap">
        <Text className="text-2xl font-black text-brand-black">
          #DEV-{returnRecord.return_number}
        </Text>
        <View className="flex-row items-center gap-2">
          <OwnerBadge owner={returnRecord.owner} />
          <ReturnStatusBadge status={returnRecord.status} />
        </View>
      </View>

      <View className="gap-2 pt-3 border-t border-gray-100">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <Store size={14} color="#6B7280" />
            <Text className="text-brand-gray text-xs ml-1.5">Plataforma:</Text>
          </View>
          <Text className="text-brand-black font-bold text-xs">
            {returnRecord.platform}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-brand-gray text-xs">Condición:</Text>
          <Text className="text-brand-black font-semibold text-xs">
            {getReturnConditionLabel(returnRecord.condition)}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <User size={14} color="#6B7280" />
            <Text className="text-brand-gray text-xs ml-1.5">
              Registrada por:
            </Text>
          </View>
          <Text className="text-brand-black font-semibold text-xs">
            {returnRecord.user_name}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <Calendar size={14} color="#6B7280" />
            <Text className="text-brand-gray text-xs ml-1.5">Fecha:</Text>
          </View>
          <Text className="text-brand-black font-medium text-xs">
            {formatColombiaDate(returnRecord.created_at, { withSeconds: true })}
          </Text>
        </View>

        {returnRecord.reason ? (
          <View className="mt-2 p-3 bg-gray-50 rounded-xl border border-gray-100">
            <Text className="text-[10px] font-bold text-brand-gray uppercase mb-0.5">
              Motivo
            </Text>
            <Text className="text-xs text-brand-black">
              {returnRecord.reason}
            </Text>
          </View>
        ) : null}

        {returnRecord.notes ? (
          <View className="p-3 bg-gray-50 rounded-xl border border-gray-100">
            <Text className="text-[10px] font-bold text-brand-gray uppercase mb-0.5">
              Observaciones
            </Text>
            <Text className="text-xs text-brand-black">
              {returnRecord.notes}
            </Text>
          </View>
        ) : null}

        {returnRecord.movement_id ? (
          <TouchableOpacity
            onPress={() =>
              router.push(`/movements/${returnRecord.movement_id}` as any)
            }
            className="mt-1 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex-row items-center justify-between"
          >
            <Text className="text-emerald-800 text-xs font-bold">
              Reingresada al inventario (ver movimiento asociado)
            </Text>
            <Text className="text-emerald-700 text-xs font-black">Ver ›</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}
