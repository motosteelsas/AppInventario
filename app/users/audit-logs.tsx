import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { userService, AuditLogItem } from "@/features/users/services/userService";
import { router, useFocusEffect } from "expo-router";
import { ArrowLeft, ShieldCheck, User, Calendar, FileText } from "lucide-react-native";
import { formatColombiaDate } from "@/utils/dateFormat";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";

const AUDIT_PAGE_SIZE = 30;

export default function AuditLogsScreen() {
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);

  const fetchLogs = async (append = false, offsetOverride = 0) => {
    try {
      const requestOffset = append ? offsetOverride : 0;
      const data = await userService.getAuditLogs({
        limit: AUDIT_PAGE_SIZE,
        offset: requestOffset,
      });
      if (append) {
        setLogs((prev) => {
          const seen = new Set(prev.map((l) => l.id));
          return [...prev, ...data.filter((l) => !seen.has(l.id))];
        });
      } else {
        setLogs(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === AUDIT_PAGE_SIZE);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchLogs();
    }, [])
  );

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchLogs(true, nextOffset);
  };

  const renderItem = ({ item }: { item: AuditLogItem }) => (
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
          Actor: <Text className="font-bold text-brand-black">{item.user_name}</Text>
        </Text>
      </View>

      <Text className="text-brand-gray text-xs">
        Entidad: <Text className="font-semibold text-brand-black">{item.entity_type}</Text> (ID: {item.entity_id.substring(0, 8)}...)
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

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8">
      <TouchableOpacity
        onPress={() => router.back()}
        className="flex-row items-center mb-4 self-start"
      >
        <ArrowLeft size={20} color="#121212" />
        <Text className="text-brand-black font-semibold text-sm ml-2">Volver</Text>
      </TouchableOpacity>

      {/* Título */}
      <View className="mb-4">
        <Text className="text-xl font-black text-brand-black">Registro de Auditoría</Text>
        <Text className="text-brand-gray text-xs">
          Trazabilidad inmutable de operaciones administrativas y movimientos.
        </Text>
      </View>

      {/* Lista */}
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#DC2626" />
          <Text className="text-brand-gray text-xs mt-3">Consultando registros...</Text>
        </View>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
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
              onRefresh={() => {
                setIsRefreshing(true);
                fetchLogs();
              }}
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