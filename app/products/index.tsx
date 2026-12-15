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
import { router, useFocusEffect } from "expo-router";
import {
  Package,
  Search,
  Plus,
  ChevronRight,
  Boxes,
  DollarSign,
  AlertCircle,
  X,
  Tag,
  Layers,
} from "lucide-react-native";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";
import {
  applyInventoryFiltersAndSort,
  buildWarehouseBreakdownByProduct,
  consolidateProductsById,
  extractWarehouseOptions,
  InventoryFiltersPanel,
  WarehouseFilterOption,
} from "@/components/InventoryFiltersPanel";

const PRODUCTS_PAGE_SIZE = 40;

interface GroupedProduct {
  key: string;
  baseName: string;
  brand: string | null;
  motorcycleReference: string | null;
  items: ProductInventoryItem[];
  totalQuantity: number;
  hasVariants: boolean;
}

export default function ProductsListScreen() {
  const { role } = useAuth();
  const [products, setProducts] = useState<ProductInventoryItem[]>([]);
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
  const [error, setError] = useState<string | null>(null);

  const canCreateProduct = role === "admin" || role === "warehouse";

  const fetchProducts = async (
    searchTerm = search,
    append = false,
    offsetOverride = 0,
    brand = brandFilter,
    motoRef = motoRefFilter,
    mode = variantMode,
    sort = sortBy,
    whId = warehouseFilter
  ) => {
    try {
      setError(null);
      const requestOffset = append ? offsetOverride : 0;
      const hasCustomFilters =
        brand.trim() !== "" ||
        motoRef.trim() !== "" ||
        mode !== "all" ||
        sort !== "name_asc" ||
        whId !== "all";

      const data = await productService.getProductsWithInventory(
        searchTerm,
        hasCustomFilters
          ? {
              warehouseId: whId !== "all" ? whId : null,
              limit: PRODUCTS_PAGE_SIZE,
              offset: requestOffset,
              brand: brand.trim() || null,
              motorcycleReference: motoRef.trim() || null,
              variantMode: mode,
              sortBy: sort,
            }
          : {
              limit: PRODUCTS_PAGE_SIZE,
              offset: requestOffset,
            }
      );
      setWarehouseOptions((prev) => extractWarehouseOptions(data, prev));
      if (append) {
        setProducts((prev) => {
          const seen = new Set(prev.map((p) => `${p.product_id}-${p.warehouse_id}`));
          return [
            ...prev,
            ...data.filter((p) => !seen.has(`${p.product_id}-${p.warehouse_id}`)),
          ];
        });
      } else {
        setProducts(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === PRODUCTS_PAGE_SIZE);
    } catch (err: any) {
      setError(err?.message || "Error al cargar la lista de productos.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  };

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchProducts(search, true, nextOffset);
  };

  const handleResetFilters = () => {
    setBrandFilter("");
    setMotoRefFilter("");
    setVariantMode("all");
    setSortBy("name_asc");
    setWarehouseFilter("all");
    fetchProducts(search, false, 0, "", "", "all", "name_asc", "all");
  };

  useFocusEffect(
    useCallback(() => {
      fetchProducts();
    }, [])
  );

  const handleSearchChange = (text: string) => {
    setSearch(text);
    fetchProducts(text);
  };

  const handleClearSearch = () => {
    setSearch("");
    fetchProducts("");
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Desglose por bodega y consolidación multi-bodega por product_id
  const scopedWarehouseItems = useMemo(
    () =>
      warehouseFilter !== "all"
        ? products.filter((p) => p.warehouse_id === warehouseFilter)
        : products,
    [products, warehouseFilter]
  );

  const warehouseBreakdown = useMemo(
    () => buildWarehouseBreakdownByProduct(scopedWarehouseItems),
    [scopedWarehouseItems]
  );

  const consolidatedProducts = useMemo(
    () => consolidateProductsById(scopedWarehouseItems),
    [scopedWarehouseItems]
  );

  const filteredProducts = useMemo(
    () =>
      applyInventoryFiltersAndSort(consolidatedProducts, {
        brandFilter,
        motoRefFilter,
        variantMode,
        sortBy,
      }),
    [consolidatedProducts, brandFilter, motoRefFilter, variantMode, sortBy]
  );

  const groupedProducts = useMemo<GroupedProduct[]>(() => {
    const map = new Map<string, GroupedProduct>();

    for (const item of filteredProducts) {
      const normalized = [
        item.product_name.trim().toLowerCase(),
        (item.product_brand || "").trim().toLowerCase(),
        (item.motorcycle_reference || "").trim().toLowerCase(),
      ].join("|");
      const existing = map.get(normalized);
      if (existing) {
        existing.items.push(item);
        existing.totalQuantity += Number(item.quantity || 0);
        existing.hasVariants = true;
      } else {
        map.set(normalized, {
          key: normalized + "-" + item.product_id,
          baseName: item.product_name,
          brand: item.product_brand || null,
          motorcycleReference: item.motorcycle_reference || null,
          items: [item],
          totalQuantity: Number(item.quantity || 0),
          hasVariants: Boolean(item.product_variant),
        });
      }
    }

    const groups = Array.from(map.values());
    return groups.sort((a, b) => {
      switch (sortBy) {
        case "name_desc":
          return b.baseName.localeCompare(a.baseName, "es");
        case "stock_asc":
          return a.totalQuantity - b.totalQuantity;
        case "stock_desc":
          return b.totalQuantity - a.totalQuantity;
        case "cost_asc":
          return (
            Math.min(...a.items.map((it) => Number(it.average_cost))) -
            Math.min(...b.items.map((it) => Number(it.average_cost)))
          );
        case "cost_desc":
          return (
            Math.max(...b.items.map((it) => Number(it.average_cost))) -
            Math.max(...a.items.map((it) => Number(it.average_cost)))
          );
        case "sale_price_asc":
          return (
            Math.min(...a.items.map((it) => Number(it.sale_price || 0))) -
            Math.min(...b.items.map((it) => Number(it.sale_price || 0)))
          );
        case "sale_price_desc":
          return (
            Math.max(...b.items.map((it) => Number(it.sale_price || 0))) -
            Math.max(...a.items.map((it) => Number(it.sale_price || 0)))
          );
        case "name_asc":
        default:
          return a.baseName.localeCompare(b.baseName, "es");
      }
    });
  }, [filteredProducts, sortBy]);

  const renderGroupCard = ({ item: group }: { item: GroupedProduct }) => {
    // Producto simple (sin variaciones)
    if (!group.hasVariants && group.items.length === 1) {
      const prod = group.items[0];
      return (
        <TouchableOpacity
          onPress={() => router.push(`/products/${prod.product_id}`)}
          className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm hover:border-brand-black transition-all cursor-pointer"
        >
          <View className="flex-row items-center justify-between mb-2">
            <View className="flex-row items-center flex-1 mr-2">
              <View className="w-9 h-9 rounded-xl bg-gray-100 items-center justify-center mr-3">
                <Package size={20} color="#121212" />
              </View>
              <View className="flex-1">
                <Text className="text-brand-black font-bold text-base" numberOfLines={1}>
                  {prod.product_name}
                </Text>
                {(prod.product_brand || prod.motorcycle_reference) ? (
                  <View className="flex-row items-center flex-wrap gap-1.5 mt-1">
                    {prod.product_brand ? (
                      <View className="px-2 py-0.5 rounded bg-gray-100">
                        <Text className="text-[10px] font-bold text-brand-black">
                          {prod.product_brand}
                        </Text>
                      </View>
                    ) : null}
                    {prod.motorcycle_reference ? (
                      <View className="px-2 py-0.5 rounded bg-amber-50">
                        <Text className="text-[10px] font-bold text-amber-900">
                          {prod.motorcycle_reference}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>
            </View>
            <ChevronRight size={18} color="#9CA3AF" />
          </View>

          <View className="flex-row items-center justify-between pt-3 border-t border-gray-100 mt-1 flex-wrap gap-2">
            <View className="flex-row items-center">
              <DollarSign size={15} color="#16A34A" />
              <Text className="text-brand-gray text-xs ml-0.5">Costo Unit.:</Text>
              <Text className="text-brand-black font-semibold text-xs ml-1">
                {formatCurrency(Number(prod.average_cost))}
              </Text>
            </View>

            <View className="flex-row items-center">
              <Tag size={15} color="#A16207" />
              <Text className="text-brand-gray text-xs ml-0.5">Precio Venta:</Text>
              <Text className="text-amber-800 font-bold text-xs ml-1">
                {formatCurrency(Number(prod.sale_price || 0))}
              </Text>
            </View>

            <View className="flex-row items-center">
              <Boxes size={15} color="#111111" />
              <Text className="text-brand-gray text-xs ml-1.5">Stock:</Text>
              <Text className="text-brand-black font-bold text-xs ml-1">
                {Number(prod.quantity).toFixed(0)} unid.
              </Text>
            </View>
          </View>
          {warehouseBreakdown[prod.product_id]?.length > 1 && (
            <View className="flex-row flex-wrap gap-1.5 mt-2.5 pt-2 border-t border-gray-100">
              {warehouseBreakdown[prod.product_id].map((wh) => (
                <View
                  key={`${prod.product_id}-wh-${wh.warehouse_id}`}
                  className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200"
                >
                  <Text className="text-[10px] font-bold text-blue-800">
                    {wh.warehouse_name}: {Math.round(wh.quantity)} unid.
                  </Text>
                </View>
              ))}
            </View>
          )}
        </TouchableOpacity>
      );
    }

    // Producto agrupado con variaciones
    return (
      <View className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm">
        {/* Encabezado del grupo */}
        <View className="flex-row items-center justify-between pb-3 border-b border-gray-100 flex-wrap gap-2">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 items-center justify-center mr-3">
              <Layers size={18} color="#A16207" />
            </View>
            <View className="flex-1">
              <Text className="text-brand-black font-black text-base" numberOfLines={1}>
                {group.baseName}
              </Text>
              {(group.brand || group.motorcycleReference) ? (
                <View className="flex-row items-center flex-wrap gap-1.5 mt-1">
                  {group.brand ? (
                    <View className="px-2 py-0.5 rounded bg-gray-100">
                      <Text className="text-[10px] font-bold text-brand-black">
                        {group.brand}
                      </Text>
                    </View>
                  ) : null}
                  {group.motorcycleReference ? (
                    <View className="px-2 py-0.5 rounded bg-amber-50">
                      <Text className="text-[10px] font-bold text-amber-900">
                        {group.motorcycleReference}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
              <View className="flex-row items-center gap-2 mt-0.5">
                <Text className="text-amber-800 text-[11px] font-bold">
                  {group.items.length}{" "}
                  {group.items.length === 1 ? "variación" : "variaciones"}
                </Text>
                <Text className="text-brand-gray text-[11px]">
                  • Stock total: {group.totalQuantity.toFixed(0)} unid.
                </Text>
              </View>
            </View>
          </View>

          {canCreateProduct && (
            <TouchableOpacity
              onPress={() =>
                router.push({
                  pathname: "/products/new",
                  params: {
                    name: group.baseName,
                    withVariants: "1",
                    ...(group.brand ? { brand: group.brand } : {}),
                    ...(group.motorcycleReference
                      ? { motorcycleReference: group.motorcycleReference }
                      : {}),
                  },
                })
              }
              className="flex-row items-center px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 cursor-pointer"
            >
              <Plus size={14} color="#111111" />
              <Text className="text-brand-black font-bold text-xs ml-1">
                Variación
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Filas individuales de cada variación */}
        <View className="mt-2.5 gap-2">
          {group.items.map((variantItem) => (
            <TouchableOpacity
              key={`${variantItem.product_id}-${variantItem.warehouse_id || "all"}`}
              onPress={() => router.push(`/products/${variantItem.product_id}`)}
              className="flex-row items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200/80 hover:border-brand-black transition-all cursor-pointer flex-wrap gap-2"
            >
              <View className="flex-row items-center min-w-[140px]">
                <View className="px-2.5 py-1 rounded-lg bg-brand-black">
                  <Text className="text-brand-gold font-bold text-xs">
                    {variantItem.product_variant || "Estándar"}
                  </Text>
                </View>
              </View>

              <View className="flex-row items-center gap-4 flex-wrap">
                <View className="flex-row items-center">
                  <DollarSign size={14} color="#16A34A" />
                  <Text className="text-brand-gray text-xs ml-0.5">Costo:</Text>
                  <Text className="text-brand-black font-semibold text-xs ml-1">
                    {formatCurrency(Number(variantItem.average_cost))}
                  </Text>
                </View>

                <View className="flex-row items-center">
                  <Tag size={14} color="#A16207" />
                  <Text className="text-brand-gray text-xs ml-0.5">Venta:</Text>
                  <Text className="text-amber-800 font-bold text-xs ml-1">
                    {formatCurrency(Number(variantItem.sale_price || 0))}
                  </Text>
                </View>

                <View className="flex-row items-center">
                  <Boxes size={14} color="#111111" />
                  <Text className="text-brand-black font-black text-xs ml-1">
                    {Number(variantItem.quantity).toFixed(0)} unid.
                  </Text>
                </View>

                <ChevronRight size={16} color="#9CA3AF" />
              </View>
              {warehouseBreakdown[variantItem.product_id]?.length > 1 && (
                <View className="w-full flex-row flex-wrap gap-1.5 pt-2 mt-1 border-t border-gray-200/70">
                  {warehouseBreakdown[variantItem.product_id].map((wh) => (
                    <View
                      key={`${variantItem.product_id}-wh-${wh.warehouse_id}`}
                      className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200"
                    >
                      <Text className="text-[10px] font-bold text-blue-800">
                        {wh.warehouse_name}: {Math.round(wh.quantity)} unid.
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  const listHeader = (
    <View className="pt-4 md:pt-8">
      {/* Barra de Búsqueda y Botón Crear */}
      <View className="flex-row items-center mb-4 gap-2">
        <View className="flex-1 flex-row items-center border border-brand-border bg-white rounded-xl px-3 py-2.5 shadow-sm">
          <Search size={18} color="#6B7280" />
          <TextInput
            value={search}
            onChangeText={handleSearchChange}
            placeholder="Buscar producto, marca, moto o variación..."
            placeholderTextColor="#9CA3AF"
            className="flex-1 ml-2 text-brand-black text-sm"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={handleClearSearch}>
              <X size={16} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        {canCreateProduct && (
          <TouchableOpacity
            onPress={() => router.push("/products/new")}
            className="bg-brand-gold hover:bg-brand-goldHover px-4 py-3 rounded-xl flex-row items-center justify-center shadow-sm cursor-pointer"
          >
            <Plus size={18} color="#111111" />
            <Text className="text-brand-black font-black text-xs ml-1.5 hidden sm:flex">
              Nuevo Producto
            </Text>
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
          fetchProducts(search, false, 0, txt, motoRefFilter, variantMode, sortBy, warehouseFilter);
        }}
        onMotoRefChange={(txt) => {
          setMotoRefFilter(txt);
          fetchProducts(search, false, 0, brandFilter, txt, variantMode, sortBy, warehouseFilter);
        }}
        onVariantModeChange={(mode) => {
          setVariantMode(mode);
          fetchProducts(search, false, 0, brandFilter, motoRefFilter, mode, sortBy, warehouseFilter);
        }}
        onSortChange={(nextSort) => {
          setSortBy(nextSort);
          fetchProducts(search, false, 0, brandFilter, motoRefFilter, variantMode, nextSort, warehouseFilter);
        }}
        onWarehouseChange={(nextWh) => {
          setWarehouseFilter(nextWh);
          fetchProducts(search, false, 0, brandFilter, motoRefFilter, variantMode, sortBy, nextWh);
        }}
        onReset={handleResetFilters}
      />

      {/* Mensaje de Error */}
      {error && (
        <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
          <AlertCircle size={18} color="#DC2626" />
          <Text className="text-red-700 text-xs ml-2 flex-1">{error}</Text>
        </View>
      )}
    </View>
  );

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8">
        <FlatList
          data={isLoading ? [] : groupedProducts}
          keyExtractor={(item) => item.key}
          renderItem={renderGroupCard}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={listHeader}
          ListFooterComponent={
            isLoading ? undefined : (
              <ListPaginationFooter
                itemCount={filteredProducts.length}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel="productos"
              />
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                fetchProducts();
              }}
              colors={["#EAD32D"]}
            />
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center py-14">
                <ActivityIndicator size="large" color="#EAD32D" />
                <Text className="text-brand-gray text-xs mt-3">Cargando productos...</Text>
              </View>
            ) : (
              <View className="items-center justify-center py-12 px-4 bg-white rounded-2xl border border-brand-border">
                <Package size={40} color="#9CA3AF" />
                <Text className="text-brand-black font-bold text-base mt-3 text-center">
                  No se encontraron productos
                </Text>
                <Text className="text-brand-gray text-xs text-center mt-1">
                  {search || brandFilter || motoRefFilter || variantMode !== "all" || warehouseFilter !== "all"
                    ? "No hay productos ni variaciones que coincidan con los filtros."
                    : "No hay productos registrados en el inventario."}
                </Text>
                {canCreateProduct && !search && (
                  <TouchableOpacity
                    onPress={() => router.push("/products/new")}
                    className="bg-brand-gold px-4 py-2.5 rounded-xl mt-4 flex-row items-center cursor-pointer"
                  >
                    <Plus size={16} color="#111111" />
                    <Text className="text-brand-black font-black text-xs ml-1.5">
                      Crear Primer Producto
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
