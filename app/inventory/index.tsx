import React, { useState, useCallback, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  InventorySortOption,
  InventoryVariantFilter,
  productService,
  ProductInventoryItem,
} from "@/features/products/services/productService";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";
import {
  applyInventoryFiltersAndSort,
  extractWarehouseOptions,
  InventoryFiltersPanel,
  WarehouseFilterOption,
} from "@/components/InventoryFiltersPanel";
import { router, useFocusEffect } from "expo-router";
import {
  Boxes,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  ArrowRightLeft,
  History,
  X,
} from "lucide-react-native";

const INVENTORY_PAGE_SIZE = 30;

export default function InventoryOverviewScreen() {
  const { role } = useAuth();
  const [items, setItems] = useState<ProductInventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [motoRefFilter, setMotoRefFilter] = useState("");
  const [variantMode, setVariantMode] = useState<InventoryVariantFilter>("all");
  const [sortBy, setSortBy] = useState<InventorySortOption>("name_asc");
  const [warehouseFilter, setWarehouseFilter] = useState<string>("all");
  const [warehouseOptions, setWarehouseOptions] = useState<WarehouseFilterOption[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(true);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);

  const canRegister = role === "admin" || role === "warehouse";

  const fetchInventory = async (
    query = search,
    append = false,
    offsetOverride = 0,
    brand = brandFilter,
    motoRef = motoRefFilter,
    mode = variantMode,
    sort = sortBy,
    whId = warehouseFilter
  ) => {
    try {
      const requestOffset = append ? offsetOverride : 0;
      const hasCustomFilters =
        brand.trim() !== "" ||
        motoRef.trim() !== "" ||
        mode !== "all" ||
        sort !== "name_asc" ||
        whId !== "all";

      const data = await productService.getProductsWithInventory(
        query,
        hasCustomFilters
          ? {
              warehouseId: whId !== "all" ? whId : null,
              limit: INVENTORY_PAGE_SIZE,
              offset: requestOffset,
              brand: brand.trim() || null,
              motorcycleReference: motoRef.trim() || null,
              variantMode: mode,
              sortBy: sort,
            }
          : {
              limit: INVENTORY_PAGE_SIZE,
              offset: requestOffset,
            }
      );
      setWarehouseOptions((prev) => extractWarehouseOptions(data, prev));
      if (append) {
        setItems((prev) => {
          const seen = new Set(prev.map((i) => `${i.product_id}-${i.warehouse_id}`));
          return [
            ...prev,
            ...data.filter((i) => !seen.has(`${i.product_id}-${i.warehouse_id}`)),
          ];
        });
      } else {
        setItems(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === INVENTORY_PAGE_SIZE);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  };

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchInventory(search, true, nextOffset);
  };

  const handleResetFilters = () => {
    setBrandFilter("");
    setMotoRefFilter("");
    setVariantMode("all");
    setSortBy("name_asc");
    setWarehouseFilter("all");
    fetchInventory(search, false, 0, "", "", "all", "name_asc", "all");
  };

  useFocusEffect(
    useCallback(() => {
      fetchInventory();
    }, [])
  );

  // Respaldo local de filtrado y ordenamiento coherente con la consulta en servidor
  const displayedItems = useMemo(
    () =>
      applyInventoryFiltersAndSort(items, {
        brandFilter,
        motoRefFilter,
        variantMode,
        sortBy,
        warehouseFilter,
      }),
    [items, brandFilter, motoRefFilter, variantMode, sortBy, warehouseFilter]
  );

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const renderItem = ({ item }: { item: ProductInventoryItem }) => (
    <TouchableOpacity
      onPress={() => router.push(`/products/${item.product_id}`)}
      className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50"
    >
      <View className="flex-row items-center justify-between mb-1 gap-2">
        <View className="flex-row items-center flex-1 flex-wrap gap-2">
          <Text className="text-base font-bold text-brand-black" numberOfLines={1}>
            {item.product_name}
          </Text>
          {item.product_variant ? (
            <View className="px-2 py-0.5 rounded-md bg-brand-black">
              <Text className="text-brand-gold font-bold text-[11px]">
                {item.product_variant}
              </Text>
            </View>
          ) : null}
          {item.product_brand ? (
            <View className="px-2 py-0.5 rounded-md bg-gray-100">
              <Text className="text-brand-black font-semibold text-[10px]">
                {item.product_brand}
              </Text>
            </View>
          ) : null}
          {item.motorcycle_reference ? (
            <View className="px-2 py-0.5 rounded-md bg-amber-50">
              <Text className="text-amber-900 font-semibold text-[10px]">
                {item.motorcycle_reference}
              </Text>
            </View>
          ) : null}
        </View>
        <Text className="text-sm font-black text-brand-black">
          {Number(item.quantity).toFixed(0)} und
        </Text>
      </View>

      <View className="flex-row items-center justify-between pt-2 border-t border-gray-100 mt-2 flex-wrap gap-2">
        <Text className="text-brand-gray text-xs">
          Costo Prom: <Text className="font-semibold text-brand-black">{formatCurrency(Number(item.average_cost))}</Text>
        </Text>
        <Text className="text-brand-gray text-xs">
          Venta: <Text className="font-semibold text-amber-800">{formatCurrency(Number(item.sale_price || 0))}</Text>
        </Text>
        <Text className="text-brand-gray text-xs">
          Valor Total: <Text className="font-bold text-brand-black">{formatCurrency(Number(item.total_value))}</Text>
        </Text>
      </View>
      {item.warehouse_name ? (
        <View className="flex-row items-center mt-2">
          <View className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200">
            <Text className="text-[11px] font-bold text-blue-800">
              Bodega: {item.warehouse_name}
            </Text>
          </View>
        </View>
      ) : null}
    </TouchableOpacity>
  );

  const listHeader = (
    <View className="pt-4 md:pt-8">
      {/* Botones de Acción Rápida si es Admin o Bodega */}
      {canRegister && (
        <View className="flex-row flex-wrap gap-2 mb-4">
          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=receipt")}
            className="flex-1 min-w-[75px] bg-emerald-700 py-3 rounded-xl flex-row items-center justify-center shadow-sm"
          >
            <ArrowDownLeft size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-1.5">Entrada</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=issue")}
            className="flex-1 min-w-[75px] bg-brand-gold py-3 rounded-xl flex-row items-center justify-center shadow-sm"
          >
            <ArrowUpRight size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-1.5">Salida</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=adjustment_in")}
            className="flex-1 min-w-[75px] bg-brand-black py-3 rounded-xl flex-row items-center justify-center shadow-sm"
          >
            <ArrowLeftRight size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-1.5">Ajuste</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=transfer")}
            className="flex-1 min-w-[85px] bg-blue-700 py-3 rounded-xl flex-row items-center justify-center shadow-sm"
          >
            <ArrowRightLeft size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-1.5">Traslado</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Buscador */}
      <View className="flex-row items-center border border-brand-border bg-white rounded-xl px-3 py-2.5 mb-3 shadow-sm">
        <Search size={18} color="#6B7280" />
        <TextInput
          value={search}
          onChangeText={(txt) => {
            setSearch(txt);
            fetchInventory(txt);
          }}
          placeholder="Buscar producto por nombre..."
          placeholderTextColor="#9CA3AF"
          className="flex-1 ml-2 text-brand-black text-sm"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => { setSearch(""); fetchInventory(""); }}>
            <X size={16} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Panel de Filtros y Ordenamiento */}
      <InventoryFiltersPanel
        brandFilter={brandFilter}
        motoRefFilter={motoRefFilter}
        variantMode={variantMode}
        sortBy={sortBy}
        warehouseFilter={warehouseFilter}
        warehouseOptions={warehouseOptions}
        isOpen={filtersOpen}
        onToggleOpen={() => setFiltersOpen((prev) => !prev)}
        onBrandChange={(txt) => {
          setBrandFilter(txt);
          fetchInventory(search, false, 0, txt, motoRefFilter, variantMode, sortBy, warehouseFilter);
        }}
        onMotoRefChange={(txt) => {
          setMotoRefFilter(txt);
          fetchInventory(search, false, 0, brandFilter, txt, variantMode, sortBy, warehouseFilter);
        }}
        onVariantModeChange={(mode) => {
          setVariantMode(mode);
          fetchInventory(search, false, 0, brandFilter, motoRefFilter, mode, sortBy, warehouseFilter);
        }}
        onSortChange={(nextSort) => {
          setSortBy(nextSort);
          fetchInventory(search, false, 0, brandFilter, motoRefFilter, variantMode, nextSort, warehouseFilter);
        }}
        onWarehouseChange={(nextWh) => {
          setWarehouseFilter(nextWh);
          fetchInventory(search, false, 0, brandFilter, motoRefFilter, variantMode, sortBy, nextWh);
        }}
        onReset={handleResetFilters}
      />

      {/* Acceso a Historial General */}
      <TouchableOpacity
        onPress={() => router.push("/movements")}
        className="flex-row items-center justify-between p-3 bg-gray-100 rounded-xl mb-4"
      >
        <View className="flex-row items-center">
          <History size={16} color="#121212" />
          <Text className="text-brand-black font-bold text-xs ml-2">
            Ver Historial Completo de Movimientos
          </Text>
        </View>
        <Text className="text-yellow-700 font-bold text-xs">Consultar ›</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8">
        <FlatList
          data={isLoading ? [] : displayedItems}
          keyExtractor={(item) => `${item.product_id}-${item.warehouse_id}`}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={listHeader}
          ListFooterComponent={
            isLoading ? undefined : (
              <ListPaginationFooter
                itemCount={displayedItems.length}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel="registros"
              />
            )
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center py-14">
                <ActivityIndicator size="large" color="#A16207" />
                <Text className="text-brand-gray text-xs mt-3">Cargando existencias...</Text>
              </View>
            ) : (
              <View className="items-center justify-center py-12 px-6 bg-white rounded-2xl border border-brand-border">
                <Boxes size={36} color="#9CA3AF" />
                <Text className="text-brand-black font-bold text-sm mt-2 text-center">
                  No hay existencias que coincidan con los filtros
                </Text>
              </View>
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                fetchInventory();
              }}
              colors={["#DC2626"]}
            />
          }
        />
      </View>
    </View>
  );
}