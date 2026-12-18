import React from "react";
import { Text, View } from "react-native";
import { UserItem } from "@/features/users/services/userService";
import { formatColombiaDate } from "@/utils/dateFormat";

interface UserProfileSummaryCardProps {
  profileUser: UserItem;
}

/** Displays user full name, account status badge, email, role, and creation date. */
export function UserProfileSummaryCard({
  profileUser,
}: UserProfileSummaryCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <View className="flex-row items-center justify-between mb-2">
        <Text className="text-2xl font-black text-brand-black">
          {profileUser.full_name}
        </Text>
        <View
          className={`px-2.5 py-1 rounded-lg ${
            profileUser.is_active ? "bg-emerald-100" : "bg-gray-100"
          }`}
        >
          <Text
            className={`text-[10px] font-bold uppercase ${
              profileUser.is_active ? "text-emerald-800" : "text-gray-600"
            }`}
          >
            {profileUser.is_active ? "Cuenta Activa" : "Cuenta Inactiva"}
          </Text>
        </View>
      </View>
      <Text className="text-brand-gray text-xs mb-4">{profileUser.email}</Text>

      <View className="pt-3 border-t border-gray-100 flex-row items-center justify-between">
        <Text className="text-xs text-brand-gray">Rol Actual:</Text>
        <Text className="text-xs font-black uppercase text-brand-black">
          {profileUser.role}
        </Text>
      </View>

      <View className="pt-2 flex-row items-center justify-between">
        <Text className="text-xs text-brand-gray">Fecha de Creación:</Text>
        <Text className="text-xs font-medium text-brand-black">
          {formatColombiaDate(profileUser.created_at)}
        </Text>
      </View>
    </View>
  );
}
