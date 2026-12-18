import React from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { ClipboardList, Plus, ShieldAlert } from "lucide-react-native";
import { UserListCard } from "@/features/users/components/UserListCard";
import {
  useUsersList,
  UserStatusFilter,
} from "@/features/users/hooks/useUsersList";

const STATUS_TABS: ReadonlyArray<{ key: UserStatusFilter; label: string }> = [
  { key: "all", label: "Todos" },
  { key: "active", label: "Activos" },
  { key: "inactive", label: "Inactivos" },
];

export default function UsersListScreen() {
  const {
    currentUserId,
    filteredUsers,
    statusFilter,
    setStatusFilter,
    isLoading,
    isRefreshing,
    canManage,
    canCreateUser,
    handleRefresh,
  } = useUsersList();

  if (!canManage) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ShieldAlert size={48} color="#DC2626" />
        <Text className="text-brand-black font-black text-xl mt-3 text-center">
          Acceso Denegado
        </Text>
        <Text className="text-brand-gray text-xs text-center mt-1 mb-6">
          Su rol no tiene autorización para gestionar usuarios del sistema.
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

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8">
        <View className="flex-row gap-2 mb-4">
          {canCreateUser && (
            <TouchableOpacity
              onPress={() => router.push("/users/new")}
              className="flex-1 bg-brand-black py-3 rounded-xl flex-row items-center justify-center shadow-sm active:bg-neutral-800"
            >
              <Plus size={16} color="#FFFFFF" />
              <Text className="text-white font-bold text-xs ml-1.5">
                Nuevo Usuario
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            onPress={() => router.push("/users/audit-logs")}
            className={`${
              canCreateUser ? "px-4" : "flex-1 justify-center"
            } py-3 bg-white border border-brand-border rounded-xl flex-row items-center shadow-sm active:bg-gray-50`}
          >
            <ClipboardList size={16} color="#121212" />
            <Text className="text-brand-black font-bold text-xs ml-1.5">
              Auditoría
            </Text>
          </TouchableOpacity>
        </View>

        <View className="flex-row bg-gray-100 p-1 rounded-xl border border-brand-border mb-4">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <TouchableOpacity
                key={tab.key}
                onPress={() => setStatusFilter(tab.key)}
                className={`flex-1 py-2 rounded-lg items-center justify-center ${
                  active ? "bg-brand-black shadow-sm" : ""
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    active ? "text-brand-gold" : "text-brand-gray"
                  }`}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#DC2626" />
            <Text className="text-brand-gray text-xs mt-3">
              Cargando usuarios...
            </Text>
          </View>
        ) : (
          <FlatList
            data={filteredUsers}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <UserListCard
                item={item}
                isCurrentUser={item.id === currentUserId}
                onPress={() => router.push(`/users/${item.id}`)}
              />
            )}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                colors={["#DC2626"]}
              />
            }
          />
        )}
      </View>
    </View>
  );
}
