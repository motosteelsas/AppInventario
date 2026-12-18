import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import {
  Boxes,
  ChevronRight,
  ShieldCheck,
  UserCheck,
} from "lucide-react-native";
import { UserItem } from "@/features/users/services/userService";
import { ROLE_UI_MAP } from "@/features/users/constants/roleUi";
import { UserRole } from "@/types/database";

const ROLE_ICONS: Record<UserRole, typeof ShieldCheck> = {
  admin: ShieldCheck,
  supervisor: UserCheck,
  warehouse: Boxes,
};

interface UserListCardProps {
  item: UserItem;
  isCurrentUser: boolean;
  onPress: () => void;
}

/** User directory summary card with role and account status badges. */
export function UserListCard({
  item,
  isCurrentUser,
  onPress,
}: UserListCardProps) {
  const roleMeta = ROLE_UI_MAP[item.role];
  const RoleIcon = ROLE_ICONS[item.role];

  return (
    <TouchableOpacity
      onPress={onPress}
      className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50"
    >
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-1 mr-2">
          <View className="flex-row items-center">
            <Text
              className="text-brand-black font-bold text-base mr-2"
              numberOfLines={1}
            >
              {item.full_name}
            </Text>
            {isCurrentUser ? (
              <View className="bg-gray-100 px-2 py-0.5 rounded-md">
                <Text className="text-[10px] font-bold text-brand-black">
                  Tú
                </Text>
              </View>
            ) : null}
          </View>
          <Text className="text-brand-gray text-xs mt-0.5">{item.email}</Text>
        </View>
        <ChevronRight size={18} color="#9CA3AF" />
      </View>

      <View className="flex-row items-center justify-between pt-2.5 border-t border-gray-100 mt-1">
        <View className="flex-row items-center gap-2">
          {roleMeta && RoleIcon ? (
            <View
              className={`flex-row items-center border px-2 py-0.5 rounded-md ${roleMeta.activeBgClass}`}
            >
              <RoleIcon size={11} color={roleMeta.iconColor} />
              <Text
                className={`text-[10px] font-bold uppercase ml-1 ${roleMeta.activeTextClass}`}
              >
                {roleMeta.label}
              </Text>
            </View>
          ) : null}
          <View
            className={`px-2 py-0.5 rounded-md ${
              item.is_active ? "bg-emerald-50" : "bg-gray-100"
            }`}
          >
            <Text
              className={`text-[10px] font-bold uppercase ${
                item.is_active ? "text-emerald-700" : "text-gray-500"
              }`}
            >
              {item.is_active ? "Activo" : "Inactivo"}
            </Text>
          </View>
        </View>
        <Text className="text-brand-gray text-[11px]">
          Ver perfil y actividad ›
        </Text>
      </View>
    </TouchableOpacity>
  );
}
