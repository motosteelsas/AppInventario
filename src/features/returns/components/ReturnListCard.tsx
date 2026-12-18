import React from "react";
import { View, Text, TouchableOpacity } from "react-native";
import { router } from "expo-router";
import { ReturnRecord } from "@/features/returns/services/returnService";
import {
  OwnerBadge,
  ReturnStatusBadge,
  getReturnConditionLabel,
} from "@/features/returns/components/ReturnBadges";
import { formatColombiaDate } from "@/utils/dateFormat";
import { Calendar, ChevronRight, Store, User } from "lucide-react-native";

interface ReturnListCardProps {
  item: ReturnRecord;
}

/** Card item displaying summary metadata for a single return record. */
export function ReturnListCard({ item }: ReturnListCardProps) {
  const firstProduct = item.items[0];
  const extraCount = item.items.length > 1 ? ` (+${item.items.length - 1})` : "";

  return (
    <TouchableOpacity
      onPress={() => router.push(`/returns/${item.id}` as any)}
      className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50"
    >
      <View className="flex-row items-center justify-between mb-2 gap-2 flex-wrap">
        <View className="flex-row items-center gap-2 flex-wrap">
          <Text className="text-base font-black text-brand-black">
            #DEV-{item.return_number}
          </Text>
          <OwnerBadge owner={item.owner} />
          <ReturnStatusBadge status={item.status} />
        </View>
        <ChevronRight size={18} color="#9CA3AF" />
      </View>

      <View className="flex-row items-center mb-1.5">
        <Store size={13} color="#6B7280" />
        <Text className="text-brand-black font-semibold text-xs ml-1.5">
          {item.platform}
        </Text>
        <Text className="text-brand-gray text-xs mx-1.5">•</Text>
        <Text className="text-brand-gray text-xs">
          {getReturnConditionLabel(item.condition)}
        </Text>
      </View>

      {firstProduct ? (
        <Text
          className="text-brand-black text-xs font-medium mb-1"
          numberOfLines={1}
        >
          {firstProduct.product_name}
          {firstProduct.product_variant ? ` (${firstProduct.product_variant})` : ""}
          {extraCount} •{" "}
          <Text className="font-bold">
            {Math.round(item.total_units)} und
          </Text>
        </Text>
      ) : null}

      {item.reason ? (
        <Text className="text-brand-gray text-xs italic mb-1" numberOfLines={1}>
          Motivo: {item.reason}
        </Text>
      ) : null}

      <View className="flex-row items-center justify-between pt-2.5 border-t border-gray-100 mt-1">
        <View className="flex-row items-center">
          <User size={12} color="#9CA3AF" />
          <Text className="text-brand-gray text-[11px] ml-1">
            {item.user_name}
          </Text>
        </View>
        <View className="flex-row items-center">
          <Calendar size={12} color="#9CA3AF" />
          <Text className="text-brand-gray text-[11px] ml-1">
            {formatColombiaDate(item.created_at)}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}
