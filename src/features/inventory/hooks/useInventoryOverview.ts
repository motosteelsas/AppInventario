import { useState, useCallback, useMemo, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import {
  InventorySortOption,
  InventoryVariantFilter,
  productService,
  ProductInventoryItem,
} from "@/features/products/services/productService";
import {
  applyInventoryFiltersAndSort,
  extractWarehouseOptions,
  WarehouseFilterOption,
} from "@/utils/inventoryFilters";
import { useDebouncedScheduler } from "@/hooks/useDebouncedCallback";

export const INVENTORY_PAGE_SIZE = 30;

interface InventoryFetchOverrides {
  query?: string;
  append?: boolean;
  offset?: number;
  brand?: string;
  motoRef?: string;
  mode?: InventoryVariantFilter;
  sort?: InventorySortOption;
  warehouseId?: string;
}

/**
 * Manages stock list fetching, debounced text filters, stale-response guarding,
 * pagination, and RBAC quick-action visibility for the Inventory Overview screen.
 */
export function useInventoryOverview() {
  const { role } = useAuth();
  const [items, setItems] = useState<ProductInventoryItem[]>([]);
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

  const { schedule: scheduleTextSearch, cancel: cancelTextSearch } =
    useDebouncedScheduler(280);
  const requestSeqRef = useRef(0);
  const latestFiltersRef = useRef({
    search,
    brandFilter,
    motoRefFilter,
    variantMode,
    sortBy,
    warehouseFilter,
  });
  latestFiltersRef.current = {
    search,
    brandFilter,
    motoRefFilter,
    variantMode,
    sortBy,
    warehouseFilter,
  };

  const canRegister = hasPermission(role, "inventory:operate");

  const fetchInventory = async (overrides: InventoryFetchOverrides = {}) => {
    const current = latestFiltersRef.current;
    const query = overrides.query ?? current.search;
    const append = overrides.append ?? false;
    const offsetOverride = overrides.offset ?? 0;
    const brand = overrides.brand ?? current.brandFilter;
    const motoRef = overrides.motoRef ?? current.motoRefFilter;
    const mode = overrides.mode ?? current.variantMode;
    const sort = overrides.sort ?? current.sortBy;
    const whId = overrides.warehouseId ?? current.warehouseFilter;

    const requestId = ++requestSeqRef.current;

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

      if (requestId !== requestSeqRef.current) return;

      setWarehouseOptions((prev) => extractWarehouseOptions(data, prev));
      if (append) {
        setItems((prev) => {
          const seen = new Set(
            prev.map((i) => `${i.product_id}-${i.warehouse_id}`)
          );
          return [
            ...prev,
            ...data.filter(
              (i) => !seen.has(`${i.product_id}-${i.warehouse_id}`)
            ),
          ];
        });
      } else {
        setItems(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === INVENTORY_PAGE_SIZE);
    } catch (err) {
      if (requestId === requestSeqRef.current) {
        console.error(err);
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

  const scheduleOrRunTextFilter = (
    rawValue: string,
    overrides: InventoryFetchOverrides
  ) => {
    if (!rawValue.trim()) {
      cancelTextSearch();
      fetchInventory(overrides);
      return;
    }
    scheduleTextSearch(() => fetchInventory(overrides));
  };

  const handleSearchChange = (txt: string) => {
    setSearch(txt);
    scheduleOrRunTextFilter(txt, { query: txt });
  };

  const handleBrandChange = (txt: string) => {
    setBrandFilter(txt);
    scheduleOrRunTextFilter(txt, { brand: txt });
  };

  const handleMotoRefChange = (txt: string) => {
    setMotoRefFilter(txt);
    scheduleOrRunTextFilter(txt, { motoRef: txt });
  };

  const handleVariantModeChange = (mode: InventoryVariantFilter) => {
    cancelTextSearch();
    setVariantMode(mode);
    fetchInventory({ mode });
  };

  const handleSortChange = (sort: InventorySortOption) => {
    cancelTextSearch();
    setSortBy(sort);
    fetchInventory({ sort });
  };

  const handleWarehouseChange = (warehouseId: string) => {
    cancelTextSearch();
    setWarehouseFilter(warehouseId);
    fetchInventory({ warehouseId });
  };

  const handleResetFilters = () => {
    cancelTextSearch();
    setBrandFilter("");
    setMotoRefFilter("");
    setVariantMode("all");
    setSortBy("name_asc");
    setWarehouseFilter("all");
    fetchInventory({
      brand: "",
      motoRef: "",
      mode: "all",
      sort: "name_asc",
      warehouseId: "all",
    });
  };

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchInventory({ append: true, offset: nextOffset });
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchInventory();
  };

  return {
    displayedItems,
    search,
    brandFilter,
    motoRefFilter,
    variantMode,
    sortBy,
    warehouseFilter,
    warehouseOptions,
    filtersOpen,
    toggleFiltersOpen: () => setFiltersOpen((prev) => !prev),
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    canRegister,
    handleSearchChange,
    handleBrandChange,
    handleMotoRefChange,
    handleVariantModeChange,
    handleSortChange,
    handleWarehouseChange,
    handleResetFilters,
    handleLoadMore,
    handleRefresh,
  };
}
