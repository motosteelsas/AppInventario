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
import { ArrowLeft, FileText, ShieldAlert } from "lucide-react-native";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";
import { AuditLogCard } from "@/features/users/components/AuditLogCard";
import { useAuditLogs } from "@/features/users/hooks/useAuditLogs";

export default function AuditLogsScreen() {
  const {
    canViewAudit,
    logs,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    handleLoadMore,
    handleRefresh,
  } = useAuditLogs();

  if (!canViewAudit) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ShieldAlert size={48} color="#DC2626" />
        <Text className="text-brand-black font-black text-xl mt-3 text-center">
          Acceso Denegado
        </Text>
        <Text className="text-brand-gray text-xs text-center mt-1 mb-6">
          Su rol no tiene autorización para consultar la auditoría del sistema.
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
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center mb-4 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">
            Volver
          </Text>
        </TouchableOpacity>

        <View className="mb-4">
          <Text className="text-xl font-black text-brand-black">
            Registro de Auditoría
          </Text>
          <Text className="text-brand-gray text-xs">
            Trazabilidad inmutable de operaciones administrativas y movimientos.
          </Text>
        </View>

        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#DC2626" />
            <Text className="text-brand-gray text-xs mt-3">
              Consultando registros...
            </Text>
          </View>
        ) : (
          <FlatList
            data={logs}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <AuditLogCard item={item} />}
            showsVerticalScrollIndicator={false}
            ListFooterComponent={
              <ListPaginationFooter
                itemCount={logs.length}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel="registros"
              />
            }
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={handleRefresh}
                colors={["#DC2626"]}
              />
            }
            ListEmptyComponent={
              <View className="items-center justify-center py-12 px-6">
                <FileText size={32} color="#9CA3AF" />
                <Text className="text-brand-black font-bold text-base text-center mt-2">
                  No hay registros de auditoría
                </Text>
              </View>
            }
          />
        )}
      </View>
    </View>
  );
}
