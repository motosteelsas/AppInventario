import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { userService, UserItem } from "@/features/users/services/userService";
import { router, useFocusEffect } from "expo-router";
import {
  Users,
  Plus,
  ShieldCheck,
  UserCheck,
  Boxes,
  ChevronRight,
  ShieldAlert,
  ClipboardList,
} from "lucide-react-native";

export default function UsersListScreen() {
  const { role, user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Regla: Admin y Supervisor pueden consultar y crear usuarios (Bodega NO puede gestionar usuarios)
  const canManage = role === "admin" || role === "supervisor";

  const fetchUsers = async () => {
    try {
      const data = await userService.getUsers();
      setUsers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (canManage) {
        fetchUsers();
      } else {
        setIsLoading(false);
      }
    }, [canManage])
  );

  const renderRoleBadge = (userRole: string) => {
    switch (userRole) {
      case "admin":
        return (
          <View className="flex-row items-center bg-red-50 border border-red-200 px-2 py-0.5 rounded-md">
            <ShieldCheck size={11} color="#DC2626" />
            <Text className="text-red-700 text-[10px] font-bold uppercase ml-1">Admin</Text>
          </View>
        );
      case "supervisor":
        return (
          <View className="flex-row items-center bg-gray-100 border border-gray-300 px-2 py-0.5 rounded-md">
            <UserCheck size={11} color="#121212" />
            <Text className="text-brand-black text-[10px] font-bold uppercase ml-1">Supervisor</Text>
          </View>
        );
      case "warehouse":
        return (
          <View className="flex-row items-center bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
            <Boxes size={11} color="#2563EB" />
            <Text className="text-blue-700 text-[10px] font-bold uppercase ml-1">Bodega</Text>
          </View>
        );
    }
  };

  const renderItem = ({ item }: { item: UserItem }) => (
    <TouchableOpacity
      onPress={() => router.push(`/users/${item.id}`)}
      className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50"
    >
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-1 mr-2">
          <View className="flex-row items-center">
            <Text className="text-brand-black font-bold text-base mr-2" numberOfLines={1}>
              {item.full_name}
            </Text>
            {item.id === currentUser?.id ? (
              <View className="bg-gray-100 px-2 py-0.5 rounded-md">
                <Text className="text-[10px] font-bold text-brand-black">Tú</Text>
              </View>
            ) : null}
          </View>
          <Text className="text-brand-gray text-xs mt-0.5">{item.email}</Text>
        </View>
        <ChevronRight size={18} color="#9CA3AF" />
      </View>

      <View className="flex-row items-center justify-between pt-2.5 border-t border-gray-100 mt-1">
        <View className="flex-row items-center gap-2">
          {renderRoleBadge(item.role)}
          <View className={`px-2 py-0.5 rounded-md ${item.is_active ? "bg-emerald-50" : "bg-gray-100"}`}>
            <Text className={`text-[10px] font-bold uppercase ${item.is_active ? "text-emerald-700" : "text-gray-500"}`}>
              {item.is_active ? "Activo" : "Inactivo"}
            </Text>
          </View>
        </View>
        <Text className="text-brand-gray text-[11px]">Ver perfil y actividad ›</Text>
      </View>
    </TouchableOpacity>
  );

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
      {/* Botones Superiores: Crear Usuario y Auditoría */}
      <View className="flex-row gap-2 mb-4">
        <TouchableOpacity
          onPress={() => router.push("/users/new")}
          className="flex-1 bg-brand-black py-3 rounded-xl flex-row items-center justify-center shadow-sm active:bg-neutral-800"
        >
          <Plus size={16} color="#FFFFFF" />
          <Text className="text-white font-bold text-xs ml-1.5">Nuevo Usuario</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/users/audit-logs")}
          className="px-4 py-3 bg-white border border-brand-border rounded-xl flex-row items-center shadow-sm active:bg-gray-50"
        >
          <ClipboardList size={16} color="#121212" />
          <Text className="text-brand-black font-bold text-xs ml-1.5">Auditoría</Text>
        </TouchableOpacity>
      </View>

      {/* Lista */}
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#DC2626" />
          <Text className="text-brand-gray text-xs mt-3">Cargando usuarios...</Text>
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                fetchUsers();
              }}
              colors={["#DC2626"]}
            />
          }
        />
      )}
    </View>
      </View>
  );
}