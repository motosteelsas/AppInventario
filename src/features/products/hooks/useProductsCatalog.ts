import { useCallback, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  InventorySortOption,
  InventoryVariantFilter,
  productService,
  ProductInventoryItem,
} from "@/features/products/services/productService";
import {
  applyInventoryFiltersAndSort,
  buildWarehouseBreakdownByProduct,
  consolidateProductsById,
  extractWarehouseOptions,
  WarehouseFilterOption,
} from "@/utils/inventoryFilters";
import {
  GroupedProduct,
  groupProductsByVariant,
} from "@/features/products/utils/groupProducts";
import { useDebouncedScheduler } from "@/hooks/useDebouncedCallback";
import { useProductTrash } from "@/features/products/hooks/useProductTrash";

export const PRODUCTS_PAGE_SIZE = 40;

interface ProductsFetchOverrides {
  searchTerm?: string;
  append?: boolean;
  offset?: number;
  brand?: string;
  motoRef?: string;
  mode?: InventoryVariantFilter;
  sort?: InventorySortOption;
  warehouseId?: string;
}

/**
 * Hook de estado, búsqueda debounced, filtrado, paginación y papelera para el catálogo de productos.
 */
export function useProductsCatalog() {
  const [statusTab, setStatusTab] = useState<"active" | "inactive">("active");
  const [products, setProducts] = useState<ProductInventoryItem[]>([]);
  const trash = useProductTrash(PRODUCTS_PAGE_SIZE);

  const [search, setSearch] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [motoRefFilter, setMotoRefFilter] = useState("");
  const [variantMode, setVariantMode] = useState<InventoryVariantFilter>("all");
  const [sortBy, setSortBy] = useState<InventorySortOption>("name_asc");
  const [warehouseFilter, setWarehouseFilter] = useState<string>("all");
  const [warehouseOptions, setWarehouseOptions] = useState<
    WarehouseFilterOption[]
  >([]);
  const [filtersOpen, setFiltersOpen] = useState(true);

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const { schedule: scheduleTextQuery, cancel: cancelTextQuery } =
    useDebouncedScheduler(280);
  const requestSeqRef = useRef(0);
  const latestStateRef = useRef({
    statusTab,
    search,
    brandFilter,
    motoRefFilter,
    variantMode,
    sortBy,
    warehouseFilter,
  });
  latestStateRef.current = {
    statusTab,
    search,
    brandFilter,
    motoRefFilter,
    variantMode,
    sortBy,
    warehouseFilter,
  };

  const fetchProducts = async (overrides: ProductsFetchOverrides = {}) => {
    const current = latestStateRef.current;
    const searchTerm = overrides.searchTerm ?? current.search;
    const append = overrides.append ?? false;
    const offsetOverride = overrides.offset ?? 0;
    const brand = overrides.brand ?? current.brandFilter;
    const motoRef = overrides.motoRef ?? current.motoRefFilter;
    const mode = overrides.mode ?? current.variantMode;
    const sort = overrides.sort ?? current.sortBy;
    const whId = overrides.warehouseId ?? current.warehouseFilter;

    const requestId = ++requestSeqRef.current;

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

      if (requestId !== requestSeqRef.current) return;

      setWarehouseOptions((prev) => extractWarehouseOptions(data, prev));
      if (append) {
        setProducts((prev) => {
          const seen = new Set(
            prev.map((p) => `${p.product_id}-${p.warehouse_id}`)
          );
          return [
            ...prev,
            ...data.filter(
              (p) => !seen.has(`${p.product_id}-${p.warehouse_id}`)
            ),
          ];
        });
      } else {
        setProducts(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === PRODUCTS_PAGE_SIZE);
    } catch (err: any) {
      if (requestId === requestSeqRef.current) {
        setError(err?.message || "Error al cargar la lista de productos.");
      }
    } finally {
      if (requestId === requestSeqRef.current) {
        setIsLoading(false);
        setIsRefreshing(false);
        setIsLoadingMore(false);
      }
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (latestStateRef.current.statusTab === "inactive") {
        trash.fetchInactiveProducts({
          searchTerm: latestStateRef.current.search,
        });
      } else {
        fetchProducts();
      }
    }, [])
  );

  const handleLoadMore = () => {
    if (statusTab === "inactive") {
      trash.loadMore(search);
      return;
    }
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchProducts({ append: true, offset: nextOffset });
  };

  const scheduleOrRun = (rawValue: string, task: () => void) => {
    if (!rawValue.trim()) {
      cancelTextQuery();
      task();
      return;
    }
    scheduleTextQuery(task);
  };

  const handleBrandChange = (txt: string) => {
    setBrandFilter(txt);
    scheduleOrRun(txt, () => fetchProducts({ brand: txt }));
  };

  const handleMotoRefChange = (txt: string) => {
    setMotoRefFilter(txt);
    scheduleOrRun(txt, () => fetchProducts({ motoRef: txt }));
  };

  const handleVariantModeChange = (mode: InventoryVariantFilter) => {
    cancelTextQuery();
    setVariantMode(mode);
    fetchProducts({ mode });
  };

  const handleSortChange = (nextSort: InventorySortOption) => {
    cancelTextQuery();
    setSortBy(nextSort);
    fetchProducts({ sort: nextSort });
  };

  const handleWarehouseChange = (nextWh: string) => {
    cancelTextQuery();
    setWarehouseFilter(nextWh);
    fetchProducts({ warehouseId: nextWh });
  };

  const handleResetFilters = () => {
    cancelTextQuery();
    setBrandFilter("");
    setMotoRefFilter("");
    setVariantMode("all");
    setSortBy("name_asc");
    setWarehouseFilter("all");
    fetchProducts({
      brand: "",
      motoRef: "",
      mode: "all",
      sort: "name_asc",
      warehouseId: "all",
    });
  };

  const handleTabChange = (nextTab: "active" | "inactive") => {
    if (nextTab === statusTab) return;
    cancelTextQuery();
    setStatusTab(nextTab);
    if (nextTab === "inactive") {
      trash.resetPagination();
      trash.fetchInactiveProducts({ searchTerm: search, append: false, offset: 0 });
    } else {
      setIsLoading(true);
      setNextOffset(0);
      setHasMore(false);
      fetchProducts({ searchTerm: search, offset: 0 });
    }
  };

  const handleSearchChange = (text: string) => {
    setSearch(text);
    scheduleOrRun(text, () => {
      if (latestStateRef.current.statusTab === "inactive") {
        trash.fetchInactiveProducts({ searchTerm: text });
      } else {
        fetchProducts({ searchTerm: text });
      }
    });
  };

  const handleClearSearch = () => {
    cancelTextQuery();
    setSearch("");
    if (statusTab === "inactive") {
      trash.fetchInactiveProducts({ searchTerm: "" });
    } else {
      fetchProducts({ searchTerm: "" });
    }
  };

  const handleRefresh = () => {
    if (statusTab === "inactive") {
      trash.refresh(search);
    } else {
      setIsRefreshing(true);
      fetchProducts();
    }
  };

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

  const groupedProducts = useMemo<GroupedProduct[]>(
    () => groupProductsByVariant(filteredProducts, sortBy),
    [filteredProducts, sortBy]
  );

  return {
    statusTab,
    inactiveProducts: trash.inactiveProducts,
    pendingRestore: trash.pendingRestore,
    setPendingRestore: trash.setPendingRestore,
    isRestoring: trash.isRestoring,
    search,
    brandFilter,
    motoRefFilter,
    variantMode,
    sortBy,
    warehouseFilter,
    warehouseOptions,
    filtersOpen,
    setFiltersOpen,
    isLoading: statusTab === "inactive" ? trash.isLoading : isLoading,
    isRefreshing: statusTab === "inactive" ? trash.isRefreshing : isRefreshing,
    isLoadingMore:
      statusTab === "inactive" ? trash.isLoadingMore : isLoadingMore,
    hasMore: statusTab === "inactive" ? trash.hasMore : hasMore,
    error: statusTab === "inactive" ? trash.error : error,
    warehouseBreakdown,
    filteredProducts,
    groupedProducts,
    handleBrandChange,
    handleMotoRefChange,
    handleVariantModeChange,
    handleSortChange,
    handleWarehouseChange,
    handleTabChange,
    handleSearchChange,
    handleClearSearch,
    handleLoadMore,
    handleResetFilters,
    handleRefresh,
    confirmRestoreProduct: () => trash.confirmRestoreProduct(search),
  };
}
