import React from "react";
import { Text, View } from "react-native";
import { User } from "lucide-react-native";
import { AuditLogItem } from "@/features/users/services/userService";
import { formatColombiaDate } from "@/utils/dateFormat";

interface AuditLogCardProps {
  item: AuditLogItem;
}

/** Displays a single immutable system audit log entry with payload snapshot. */
export function AuditLogCard({ item }: AuditLogCardProps) {
  return (
    <View className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm">
      <View className="flex-row items-center justify-between mb-2">
        <View className="px-2.5 py-1 rounded-lg bg-gray-100">
          <Text className="text-brand-black font-bold text-xs uppercase">
            {item.action}
          </Text>
        </View>
        <Text className="text-brand-gray text-[11px]">
          {formatColombiaDate(item.created_at, { withSeconds: true })}
        </Text>
      </View>

      <View className="flex-row items-center my-1">
        <User size={13} color="#6B7280" />
        <Text className="text-brand-gray text-xs ml-1.5">
          Actor:{" "}
          <Text className="font-bold text-brand-black">{item.user_name}</Text>
        </Text>
      </View>

      <Text className="text-brand-gray text-xs">
        Entidad:{" "}
        <Text className="font-semibold text-brand-black">
          {item.entity_type}
        </Text>{" "}
        (ID: {item.entity_id.substring(0, 8)}...)
      </Text>

      {item.new_values ? (
        <View className="mt-2.5 p-2 bg-gray-50 rounded-lg border border-gray-100">
          <Text className="text-[10px] text-brand-gray font-mono">
            {JSON.stringify(item.new_values)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
