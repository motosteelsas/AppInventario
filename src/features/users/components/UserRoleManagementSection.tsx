import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { UserCheck, UserX } from "lucide-react-native";
import { UserRole } from "@/types/database";
import { ROLE_UI_OPTIONS } from "@/features/users/constants/roleUi";

interface UserRoleManagementSectionProps {
  currentUserRole: UserRole;
  currentOperatorRole: UserRole | null;
  canModifyRole: boolean;
  canDeactivate: boolean;
  canReactivate: boolean;
  isUpdating: boolean;
  onSelectRole: (role: UserRole) => void;
  onRequestDeactivate: () => void;
  onRequestReactivate: () => void;
}

/** Admin-only role selector and account deactivation/reactivation actions. */
export function UserRoleManagementSection({
  currentUserRole,
  currentOperatorRole,
  canModifyRole,
  canDeactivate,
  canReactivate,
  isUpdating,
  onSelectRole,
  onRequestDeactivate,
  onRequestReactivate,
}: UserRoleManagementSectionProps) {
  const visibleRoles = ROLE_UI_OPTIONS.filter(
    (opt) => opt.role !== "admin" || currentOperatorRole === "admin"
  );

  return (
    <>
      {canModifyRole && (
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <Text className="text-sm font-bold text-brand-black uppercase tracking-wider mb-3">
            Asignar Rol
          </Text>
          <View className="flex-row gap-2">
            {visibleRoles.map((opt) => {
              const isSelected = currentUserRole === opt.role;
              return (
                <TouchableOpacity
                  key={opt.role}
                  onPress={() => onSelectRole(opt.role)}
                  disabled={isSelected || isUpdating}
                  className={`flex-1 py-2.5 rounded-xl items-center border ${
                    isSelected
                      ? opt.activeBgClass
                      : "bg-white border-brand-border"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      isSelected ? opt.activeTextClass : opt.inactiveTextClass
                    }`}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {canDeactivate && (
        <TouchableOpacity
          onPress={onRequestDeactivate}
          disabled={isUpdating}
          className="bg-red-50 border border-red-200 p-3.5 rounded-2xl flex-row items-center justify-center mb-6"
        >
          {isUpdating ? (
            <ActivityIndicator color="#DC2626" size="small" />
          ) : (
            <>
              <UserX size={18} color="#DC2626" />
              <Text className="text-red-700 font-bold text-xs ml-2">
                Desactivar Cuenta de Usuario
              </Text>
            </>
          )}
        </TouchableOpacity>
      )}

      {canReactivate && (
        <TouchableOpacity
          onPress={onRequestReactivate}
          disabled={isUpdating}
          className="bg-emerald-50 border border-emerald-200 p-3.5 rounded-2xl flex-row items-center justify-center mb-6"
        >
          {isUpdating ? (
            <ActivityIndicator color="#059669" size="small" />
          ) : (
            <>
              <UserCheck size={18} color="#059669" />
              <Text className="text-emerald-700 font-bold text-xs ml-2">
                Reactivar Cuenta de Usuario
              </Text>
            </>
          )}
        </TouchableOpacity>
      )}
    </>
  );
}
