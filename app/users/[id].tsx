import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { ArrowLeft, ShieldAlert } from "lucide-react-native";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useUserDetail } from "@/features/users/hooks/useUserDetail";
import { UserProfileSummaryCard } from "@/features/users/components/UserProfileSummaryCard";
import { UserRoleManagementSection } from "@/features/users/components/UserRoleManagementSection";
import { UserMovementsHistoryCard } from "@/features/users/components/UserMovementsHistoryCard";

export default function UserDetailScreen() {
  const {
    currentRole,
    profileUser,
    movements,
    isLoading,
    isUpdating,
    errorMessage,
    canViewUsers,
    canModifyRole,
    canDeactivate,
    canReactivate,
    pendingRole,
    setPendingRole,
    confirmDeactivateOpen,
    setConfirmDeactivateOpen,
    confirmReactivateOpen,
    setConfirmReactivateOpen,
    confirmRoleChange,
    confirmDeactivate,
    confirmReactivate,
  } = useUserDetail();

  if (!canViewUsers) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ShieldAlert size={48} color="#DC2626" />
        <Text className="text-brand-black font-black text-xl mt-3 text-center">
          Acceso Denegado
        </Text>
        <Text className="text-brand-gray text-xs text-center mt-1 mb-6">
          Su rol no tiene autorización para consultar perfiles de usuarios.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-brand-black px-6 py-3 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Regresar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#DC2626" />
        <Text className="text-brand-gray text-xs mt-3">Cargando perfil...</Text>
      </View>
    );
  }

  if (!profileUser) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <Text className="text-brand-black font-bold text-base">
          Usuario no encontrado
        </Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-4xl mx-auto p-4 md:p-8">
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center mb-4 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">
            Volver a Usuarios
          </Text>
        </TouchableOpacity>

        {errorMessage ? (
          <View className="bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
            <Text className="text-red-700 text-xs font-medium">
              {errorMessage}
            </Text>
          </View>
        ) : null}

        <UserProfileSummaryCard profileUser={profileUser} />

        <UserRoleManagementSection
          currentUserRole={profileUser.role}
          currentOperatorRole={currentRole}
          canModifyRole={canModifyRole}
          canDeactivate={canDeactivate}
          canReactivate={canReactivate}
          isUpdating={isUpdating}
          onSelectRole={setPendingRole}
          onRequestDeactivate={() => setConfirmDeactivateOpen(true)}
          onRequestReactivate={() => setConfirmReactivateOpen(true)}
        />

        <UserMovementsHistoryCard movements={movements} />
      </View>

      <ConfirmModal
        visible={pendingRole !== null}
        title="Confirmar Cambio de Rol"
        message={`¿Desea asignar el rol "${pendingRole?.toUpperCase()}" a ${profileUser.full_name}? Esta acción quedará registrada en auditoría.`}
        confirmLabel="Confirmar"
        isLoading={isUpdating}
        onConfirm={confirmRoleChange}
        onCancel={() => setPendingRole(null)}
      />

      <ConfirmModal
        visible={confirmDeactivateOpen}
        title="Confirmar Desactivación de Cuenta"
        message={`¿Está seguro de que desea desactivar la cuenta de ${profileUser.full_name}? El usuario perderá acceso inmediato pero se conservará su historial y movimientos.`}
        confirmLabel="Desactivar"
        destructive
        isLoading={isUpdating}
        onConfirm={confirmDeactivate}
        onCancel={() => setConfirmDeactivateOpen(false)}
      />

      <ConfirmModal
        visible={confirmReactivateOpen}
        title="Confirmar Reactivación de Cuenta"
        message={`¿Desea reactivar la cuenta de ${profileUser.full_name}? El usuario volverá a tener acceso al sistema con su rol asignado (${profileUser.role.toUpperCase()}).`}
        confirmLabel="Reactivar"
        isLoading={isUpdating}
        onConfirm={confirmReactivate}
        onCancel={() => setConfirmReactivateOpen(false)}
      />
    </ScrollView>
  );
}
