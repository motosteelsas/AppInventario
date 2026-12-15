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
import { inventoryService, InventoryMovementListItem } from "@/features/inventory/services/inventoryService";
import { MovementType } from "@/types/database";
import { router, useFocusEffect } from "expo-router";
import {
  ArrowRightLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  ChevronRight,
  Plus,
  Calendar,
  AlertCircle,
  FileText,
} from "lucide-react-native";
import {
  formatColombiaDate,
  DateRangePreset,
  getColombiaDateRangeBounds,
} from "@/utils/dateFormat";
import { DateRangeFilterBar } from "@/components/DateRangeFilterBar";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";

const MOVEMENTS_PAGE_SIZE = 25;

export default function MovementsListScreen() {
  const { role } = useAuth();
  const [movements, setMovements] = useState<InventoryMovementListItem[]>([]);
  const [selectedType, setSelectedType] = useState<MovementType | "all">("all");
  const [datePreset, setDatePreset] = useState<DateRangePreset>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const canRegister = role === "admin" || role === "warehouse";

  const fetchMovements = async (
    typeFilter = selectedType,
    preset = datePreset,
    cStart = customStart,
    cEnd = customEnd,
    append = false,
    offsetOverride = 0
  ) => {
    try {
      setError(null);
      const { startDate, endDate } = getColombiaDateRangeBounds(
        preset,
        cStart,
        cEnd
      );
      const requestOffset = append ? offsetOverride : 0;
      const data = await inventoryService.getMovements({
        type: typeFilter,
        startDate,
        endDate,
        limit: MOVEMENTS_PAGE_SIZE,
        offset: requestOffset,
      });
      if (append) {
        setMovements((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...prev, ...data.filter((m) => !seen.has(m.id))];
        });
      } else {
        setMovements(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === MOVEMENTS_PAGE_SIZE);
    } catch (err: any) {
      setError(err?.message || "Error al cargar el historial de movimientos.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchMovements();
    }, [selectedType, datePreset])
  );

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchMovements(selectedType, datePreset, customStart, customEnd, true, nextOffset);
  };

  const handleFilterChange = (type: MovementType | "all") => {
    setSelectedType(type);
    setIsLoading(true);
    fetchMovements(type);
  };

  const handlePresetChange = (nextPreset: DateRangePreset) => {
    setDatePreset(nextPreset);
    if (nextPreset !== "custom") {
      setIsLoading(true);
      fetchMovements(selectedType, nextPreset);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const renderBadge = (type: MovementType) => {
    switch (type) {
      case "receipt":
        return (
          <View className="flex-row items-center bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
            <ArrowDownLeft size={13} color="#059669" />
            <Text className="text-emerald-700 font-bold text-[10px] uppercase ml-1">
              Entrada
            </Text>
          </View>
        );
      case "issue":
        return (
          <View className="flex-row items-center bg-amber-50 border border-red-200 px-2.5 py-1 rounded-lg">
            <ArrowUpRight size={13} color="#A16207" />
            <Text className="text-red-700 font-bold text-[10px] uppercase ml-1">
              Salida
            </Text>
          </View>
        );
      case "adjustment_in":
        return (
          <View className="flex-row items-center bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
            <ArrowLeftRight size={13} color="#2563EB" />
            <Text className="text-blue-700 font-bold text-[10px] uppercase ml-1">
              Ajuste (+)
            </Text>
          </View>
        );
      case "adjustment_out":
        return (
          <View className="flex-row items-center bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg">
            <ArrowLeftRight size={13} color="#D97706" />
            <Text className="text-amber-700 font-bold text-[10px] uppercase ml-1">
              Ajuste (-)
            </Text>
          </View>
        );
    }
  };

  const renderItem = ({ item }: { item: InventoryMovementListItem }) => (
    <TouchableOpacity
      onPress={() => router.push(`/movements/${item.id}`)}
      className={`bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50 ${
        item.status === "cancelled" ? "opacity-75 border-red-200" : ""
      }`}
    >
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center gap-2 flex-wrap">
          <Text className="text-base font-black text-brand-black">
            #{item.movement_number}
          </Text>
          {renderBadge(item.movement_type)}
          {item.status === "cancelled" && (
            <View className="bg-red-100 px-2 py-0.5 rounded-md">
              <Text className="text-red-800 text-[10px] font-black uppercase">
                Anulado
              </Text>
            </View>
          )}
        </View>
        <ChevronRight size={18} color="#9CA3AF" />
      </View>

      <View className="flex-row items-center justify-between my-1">
        <Text className="text-brand-gray text-xs">
          Responsable: <Text className="font-semibold text-brand-black">{item.user_name}</Text>
        </Text>
        <Text className="text-brand-gray text-xs">
          Artículos: <Text className="font-semibold text-brand-black">{item.total_items}</Text>
        </Text>
      </View>

      {item.reference ? (
        <Text className="text-brand-gray text-xs italic mb-1" numberOfLines={1}>
          Ref: {item.reference}
        </Text>
      ) : null}

      <View className="flex-row items-center justify-between pt-2.5 border-t border-gray-100 mt-1">
        <View className="flex-row items-center">
          <Calendar size={13} color="#9CA3AF" />
          <Text className="text-brand-gray text-[11px] ml-1">
            {formatColombiaDate(item.created_at)}
          </Text>
        </View>
        <Text className="text-brand-black font-bold text-xs">
          Total: {formatCurrency(item.total_movement_cost)}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const listHeader = (
    <View className="pt-4 md:pt-8">
      {/* Botones de Filtro por Tipo */}
      <View className="flex-row items-center gap-1.5 mb-4 overflow-hidden">
        <TouchableOpacity
          onPress={() => handleFilterChange("all")}
          className={`px-3 py-1.5 rounded-xl ${
            selectedType === "all" ? "bg-brand-black" : "bg-white border border-brand-border"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              selectedType === "all" ? "text-white" : "text-brand-black"
            }`}
          >
            Todos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleFilterChange("receipt")}
          className={`px-3 py-1.5 rounded-xl ${
            selectedType === "receipt" ? "bg-brand-black" : "bg-white border border-brand-border"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              selectedType === "receipt" ? "text-white" : "text-brand-black"
            }`}
          >
            Entradas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleFilterChange("issue")}
          className={`px-3 py-1.5 rounded-xl ${
            selectedType === "issue" ? "bg-brand-black" : "bg-white border border-brand-border"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              selectedType === "issue" ? "text-white" : "text-brand-black"
            }`}
          >
            Salidas
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleFilterChange("adjustment_in")}
          className={`px-3 py-1.5 rounded-xl ${
            selectedType === "adjustment_in" ? "bg-brand-black" : "bg-white border border-brand-border"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              selectedType === "adjustment_in" ? "text-white" : "text-brand-black"
            }`}
          >
            Ajustes
          </Text>
        </TouchableOpacity>
      </View>

      <DateRangeFilterBar
        preset={datePreset}
        customStart={customStart}
        customEnd={customEnd}
        onSelectPreset={handlePresetChange}
        onChangeCustomStart={setCustomStart}
        onChangeCustomEnd={setCustomEnd}
        onApplyCustom={() => {
          setIsLoading(true);
          fetchMovements(selectedType, "custom", customStart, customEnd);
        }}
      />

      {/* Error */}
      {error && (
        <View className="flex-row items-center bg-amber-50 border border-red-200 p-3 rounded-xl mb-4">
          <AlertCircle size={18} color="#A16207" />
          <Text className="text-red-700 text-xs ml-2 flex-1">{error}</Text>
        </View>
      )}
    </View>
  );

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8">
        <FlatList
          data={isLoading ? [] : movements}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={listHeader}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                fetchMovements();
              }}
              colors={["#DC2626"]}
            />
          }
          ListFooterComponent={
            isLoading ? undefined : (
              <ListPaginationFooter
                itemCount={movements.length}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel="movimientos"
              />
            )
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center py-14">
                <ActivityIndicator size="large" color="#A16207" />
                <Text className="text-brand-gray text-xs mt-3">Cargando movimientos...</Text>
              </View>
            ) : (
              <View className="items-center justify-center py-12 px-6">
                <View className="w-14 h-14 rounded-2xl bg-gray-100 items-center justify-center mb-3">
                  <FileText size={28} color="#9CA3AF" />
                </View>
                <Text className="text-brand-black font-bold text-base text-center">
                  No se registraron movimientos
                </Text>
                <Text className="text-brand-gray text-xs text-center mt-1">
                  No hay movimientos que coincidan con el filtro seleccionado.
                </Text>
                {canRegister && (
                  <TouchableOpacity
                    onPress={() => router.push("/inventory/movement-new")}
                    className="bg-brand-black px-4 py-2.5 rounded-xl mt-4 flex-row items-center"
                  >
                    <Plus size={16} color="#FFFFFF" />
                    <Text className="text-white font-bold text-xs ml-1.5">
                      Registrar Primer Movimiento
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )
          }
        />
      </View>
    </View>
  );
}