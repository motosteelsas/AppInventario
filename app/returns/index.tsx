import React, { useState, useCallback, useMemo } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  RETURN_OWNERS,
  RETURN_PLATFORMS,
  ReturnRecord,
  returnService,
} from "@/features/returns/services/returnService";
import {
  OwnerBadge,
  ReturnStatusBadge,
  getReturnConditionLabel,
} from "@/features/returns/components/ReturnBadges";
import { ReturnOwner, ReturnPlatform, ReturnStatus } from "@/types/database";
import {
  DateRangePreset,
  formatColombiaDate,
  getColombiaDateRangeBounds,
} from "@/utils/dateFormat";
import { DateRangeFilterBar } from "@/components/DateRangeFilterBar";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";
import {
  Calendar,
  ChevronRight,
  Plus,
  RotateCcw,
  Search,
  Store,
  User,
  X,
} from "lucide-react-native";

const RETURNS_PAGE_SIZE = 25;

export default function ReturnsListScreen() {
  const { role } = useAuth();
  const [returnsList, setReturnsList] = useState<ReturnRecord[]>([]);
  const [ownerFilter, setOwnerFilter] = useState<ReturnOwner | "all">("all");
  const [platformFilter, setPlatformFilter] = useState<ReturnPlatform | "all">("all");
  const [statusFilter, setStatusFilter] = useState<ReturnStatus | "all">("all");
  const [datePreset, setDatePreset] = useState<DateRangePreset>("all");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canCreate = role === "admin" || role === "warehouse";

  const fetchReturns = async (
    owner = ownerFilter,
    platform = platformFilter,
    status = statusFilter,
    query = search,
    preset = datePreset,
    cStart = customStart,
    cEnd = customEnd,
    append = false,
    offsetOverride = 0
  ) => {
    try {
      setErrorMessage(null);
      const { startDate, endDate } = getColombiaDateRangeBounds(
        preset,
        cStart,
        cEnd
      );
      const hasSearch = query.trim().length > 0;
      const requestOffset = append ? offsetOverride : 0;
      const data = await returnService.getReturns({
        owner,
        platform,
        status,
        search: query,
        startDate,
        endDate,
        limit: hasSearch ? undefined : RETURNS_PAGE_SIZE,
        offset: hasSearch ? undefined : requestOffset,
      });
      if (append && !hasSearch) {
        setReturnsList((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          return [...prev, ...data.filter((r) => !seen.has(r.id))];
        });
      } else {
        setReturnsList(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(!hasSearch && data.length === RETURNS_PAGE_SIZE);
    } catch (err: any) {
      setErrorMessage(err?.message || "Error al consultar las devoluciones.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchReturns();
    }, [ownerFilter, platformFilter, statusFilter, datePreset])
  );

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchReturns(
      ownerFilter,
      platformFilter,
      statusFilter,
      search,
      datePreset,
      customStart,
      customEnd,
      true,
      nextOffset
    );
  };

  const summary = useMemo(() => {
    const total = returnsList.length;
    const motoSteelCount = returnsList.filter((r) => r.owner === "MotoSteel").length;
    const jhonCount = returnsList.filter((r) => r.owner === "Jhon").length;
    const pendingCount = returnsList.filter((r) => r.status === "pending").length;
    return { total, motoSteelCount, jhonCount, pendingCount };
  }, [returnsList]);

  const handleSearchChange = (text: string) => {
    setSearch(text);
    fetchReturns(ownerFilter, platformFilter, statusFilter, text);
  };

  const renderItem = ({ item }: { item: ReturnRecord }) => {
    const firstProduct = item.items[0];
    const extraCount = item.items.length > 1 ? ` (+${item.items.length - 1})` : "";

    return (
      <TouchableOpacity
        onPress={() => router.push(`/returns/${item.id}` as any)}
        className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50"
      >
        <View className="flex-row items-center justify-between mb-2 gap-2 flex-wrap">
          <View className="flex-row items-center gap-2 flex-wrap">
            <Text className="text-base font-black text-brand-black">
              #DEV-{item.return_number}
            </Text>
            <OwnerBadge owner={item.owner} />
            <ReturnStatusBadge status={item.status} />
          </View>
          <ChevronRight size={18} color="#9CA3AF" />
        </View>

        <View className="flex-row items-center mb-1.5">
          <Store size={13} color="#6B7280" />
          <Text className="text-brand-black font-semibold text-xs ml-1.5">
            {item.platform}
          </Text>
          <Text className="text-brand-gray text-xs mx-1.5">•</Text>
          <Text className="text-brand-gray text-xs">
            {getReturnConditionLabel(item.condition)}
          </Text>
        </View>

        {firstProduct ? (
          <Text className="text-brand-black text-xs font-medium mb-1" numberOfLines={1}>
            {firstProduct.product_name}
            {firstProduct.product_variant ? ` (${firstProduct.product_variant})` : ""}
            {extraCount} •{" "}
            <Text className="font-bold">
              {Math.round(item.total_units)} und
            </Text>
          </Text>
        ) : null}

        {item.reason ? (
          <Text className="text-brand-gray text-xs italic mb-1" numberOfLines={1}>
            Motivo: {item.reason}
          </Text>
        ) : null}

        <View className="flex-row items-center justify-between pt-2.5 border-t border-gray-100 mt-1">
          <View className="flex-row items-center">
            <User size={12} color="#9CA3AF" />
            <Text className="text-brand-gray text-[11px] ml-1">
              {item.user_name}
            </Text>
          </View>
          <View className="flex-row items-center">
            <Calendar size={12} color="#9CA3AF" />
            <Text className="text-brand-gray text-[11px] ml-1">
              {formatColombiaDate(item.created_at)}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const listHeader = (
    <View className="pt-4 md:pt-8">
      {/* Encabezado y botón Crear */}
      <View className="flex-row items-center justify-between mb-4 gap-3 flex-wrap">
        <View>
          <Text className="text-xl font-black text-brand-black">
            Gestión de Devoluciones
          </Text>
          <Text className="text-brand-gray text-xs">
            Control por plataforma y propietario (MotoSteel / Jhon)
          </Text>
        </View>

        {canCreate && (
          <TouchableOpacity
            onPress={() => router.push("/returns/new" as any)}
            className="bg-brand-black px-4 py-3 rounded-xl flex-row items-center shadow-sm active:bg-neutral-800"
          >
            <Plus size={16} color="#EAD32D" />
            <Text className="text-white font-bold text-xs ml-1.5">
              Registrar Devolución
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tarjetas Resumen */}
      <View className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-4">
        <View className="bg-white p-3.5 rounded-2xl border border-brand-border">
          <Text className="text-[10px] font-bold uppercase text-brand-gray">
            Total Listado
          </Text>
          <Text className="text-xl font-black text-brand-black mt-0.5">
            {summary.total}
          </Text>
        </View>
        <View className="bg-white p-3.5 rounded-2xl border border-brand-border">
          <Text className="text-[10px] font-bold uppercase text-brand-gray">
            MotoSteel
          </Text>
          <Text className="text-xl font-black text-brand-black mt-0.5">
            {summary.motoSteelCount}
          </Text>
        </View>
        <View className="bg-white p-3.5 rounded-2xl border border-brand-border">
          <Text className="text-[10px] font-bold uppercase text-blue-700">
            Jhon
          </Text>
          <Text className="text-xl font-black text-blue-700 mt-0.5">
            {summary.jhonCount}
          </Text>
        </View>
        <View className="bg-white p-3.5 rounded-2xl border border-brand-border">
          <Text className="text-[10px] font-bold uppercase text-amber-700">
            Pendientes
          </Text>
          <Text className="text-xl font-black text-amber-700 mt-0.5">
            {summary.pendingCount}
          </Text>
        </View>
      </View>

      {/* Buscador */}
      <View className="flex-row items-center border border-brand-border bg-white rounded-xl px-3 py-2.5 mb-3 shadow-sm">
        <Search size={18} color="#6B7280" />
        <TextInput
          value={search}
          onChangeText={handleSearchChange}
          placeholder="Buscar por producto, plataforma, motivo o #DEV..."
          placeholderTextColor="#9CA3AF"
          className="flex-1 ml-2 text-brand-black text-sm"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => handleSearchChange("")}>
            <X size={16} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filtros por Propietario y Estado */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="flex-grow-0 mb-2"
        contentContainerStyle={{ gap: 6 }}
      >
        <TouchableOpacity
          onPress={() => setOwnerFilter("all")}
          className={`px-3 py-1.5 rounded-xl ${
            ownerFilter === "all"
              ? "bg-brand-black"
              : "bg-white border border-brand-border"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              ownerFilter === "all" ? "text-white" : "text-brand-black"
            }`}
          >
            Todos (Dueño)
          </Text>
        </TouchableOpacity>
        {RETURN_OWNERS.map((owner) => (
          <TouchableOpacity
            key={owner}
            onPress={() => setOwnerFilter(owner)}
            className={`px-3 py-1.5 rounded-xl ${
              ownerFilter === owner
                ? "bg-brand-black"
                : "bg-white border border-brand-border"
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                ownerFilter === owner ? "text-brand-gold" : "text-brand-black"
              }`}
            >
              {owner}
            </Text>
          </TouchableOpacity>
        ))}

        {(["pending", "restocked", "delivered_to_owner", "damaged"] as ReturnStatus[]).map(
          (st) => {
            const labels: Record<ReturnStatus, string> = {
              pending: "Pendientes",
              restocked: "Reingresadas",
              delivered_to_owner: "Entregadas a Jhon",
              damaged: "Dañadas",
            };
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(active ? "all" : st)}
                className={`px-3 py-1.5 rounded-xl ${
                  active
                    ? "bg-amber-600"
                    : "bg-white border border-brand-border"
                }`}
              >
                <Text
                  className={`text-xs font-bold ${
                    active ? "text-white" : "text-brand-gray"
                  }`}
                >
                  {labels[st]}
                </Text>
              </TouchableOpacity>
            );
          }
        )}
      </ScrollView>

      {/* Filtros por Plataforma */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="flex-grow-0 mb-2"
        contentContainerStyle={{ gap: 6 }}
      >
        <TouchableOpacity
          onPress={() => setPlatformFilter("all")}
          className={`px-2.5 py-1 rounded-lg ${
            platformFilter === "all"
              ? "bg-gray-800"
              : "bg-gray-100 border border-gray-200"
          }`}
        >
          <Text
            className={`text-[11px] font-semibold ${
              platformFilter === "all" ? "text-white" : "text-brand-gray"
            }`}
          >
            Todas las plataformas
          </Text>
        </TouchableOpacity>
        {RETURN_PLATFORMS.map((plat) => {
          const active = platformFilter === plat;
          return (
            <TouchableOpacity
              key={plat}
              onPress={() => setPlatformFilter(active ? "all" : plat)}
              className={`px-2.5 py-1 rounded-lg ${
                active
                  ? "bg-gray-800"
                  : "bg-gray-100 border border-gray-200"
              }`}
            >
              <Text
                className={`text-[11px] font-semibold ${
                  active ? "text-white" : "text-brand-gray"
                }`}
              >
                {plat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <DateRangeFilterBar
        preset={datePreset}
        customStart={customStart}
        customEnd={customEnd}
        onSelectPreset={(nextPreset) => {
          setDatePreset(nextPreset);
          if (nextPreset !== "custom") {
            setIsLoading(true);
            fetchReturns(ownerFilter, platformFilter, statusFilter, search, nextPreset);
          }
        }}
        onChangeCustomStart={setCustomStart}
        onChangeCustomEnd={setCustomEnd}
        onApplyCustom={() => {
          setIsLoading(true);
          fetchReturns(
            ownerFilter,
            platformFilter,
            statusFilter,
            search,
            "custom",
            customStart,
            customEnd
          );
        }}
      />

      {errorMessage ? (
        <View className="bg-red-50 border border-red-200 p-3 rounded-xl mb-3">
          <Text className="text-red-700 text-xs font-medium">{errorMessage}</Text>
        </View>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8">
        <FlatList
          data={isLoading ? [] : returnsList}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={listHeader}
          ListFooterComponent={
            isLoading ? undefined : (
              <ListPaginationFooter
                itemCount={returnsList.length}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel="devoluciones"
              />
            )
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center py-14">
                <ActivityIndicator size="large" color="#A16207" />
                <Text className="text-brand-gray text-xs mt-3">
                  Cargando devoluciones...
                </Text>
              </View>
            ) : (
              <View className="items-center justify-center py-12 bg-white rounded-2xl border border-brand-border">
                <RotateCcw size={40} color="#9CA3AF" />
                <Text className="text-brand-black font-bold text-base mt-3">
                  Sin devoluciones registradas
                </Text>
                <Text className="text-brand-gray text-xs text-center mt-1 px-6">
                  No hay devoluciones que coincidan con los filtros seleccionados.
                </Text>
              </View>
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                fetchReturns();
              }}
              colors={["#A16207"]}
            />
          }
        />
      </View>
    </View>
  );
}
