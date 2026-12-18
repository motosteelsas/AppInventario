import { useState, useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import {
  inventoryService,
  InventoryMovementListItem,
} from "@/features/inventory/services/inventoryService";
import { MovementType } from "@/types/database";
import {
  DateRangePreset,
  getColombiaDateRangeBounds,
} from "@/utils/dateFormat";

export const MOVEMENTS_PAGE_SIZE = 25;

interface MovementsFetchOverrides {
  type?: MovementType | "all";
  preset?: DateRangePreset;
  customStart?: string;
  customEnd?: string;
  append?: boolean;
  offset?: number;
}

/**
 * Manages movement history pagination, single-trigger filtering, Colombia timezone
 * date bounds, and create-permission visibility.
 */
export function useMovementsList() {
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

  const requestSeqRef = useRef(0);
  const filtersRef = useRef({
    selectedType,
    datePreset,
    customStart,
    customEnd,
  });
  filtersRef.current = {
    selectedType,
    datePreset,
    customStart,
    customEnd,
  };

  const canRegister = hasPermission(role, "inventory:operate");

  const fetchMovements = async (overrides: MovementsFetchOverrides = {}) => {
    const current = filtersRef.current;
    const typeFilter = overrides.type ?? current.selectedType;
    const preset = overrides.preset ?? current.datePreset;
    const cStart = overrides.customStart ?? current.customStart;
    const cEnd = overrides.customEnd ?? current.customEnd;
    const append = overrides.append ?? false;
    const offsetOverride = overrides.offset ?? 0;

    const requestId = ++requestSeqRef.current;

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

      if (requestId !== requestSeqRef.current) return;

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
      if (requestId === requestSeqRef.current) {
        setError(
          err?.message || "Error al cargar el historial de movimientos."
        );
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
      fetchMovements();
    }, [])
  );

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchMovements({ append: true, offset: nextOffset });
  };

  const handleFilterChange = (type: MovementType | "all") => {
    setSelectedType(type);
    setIsLoading(true);
    fetchMovements({ type });
  };

  const handlePresetChange = (nextPreset: DateRangePreset) => {
    setDatePreset(nextPreset);
    if (nextPreset !== "custom") {
      setIsLoading(true);
      fetchMovements({ preset: nextPreset });
    }
  };

  const handleApplyCustomDates = () => {
    setIsLoading(true);
    fetchMovements({
      preset: "custom",
      customStart,
      customEnd,
    });
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchMovements();
  };

  return {
    movements,
    selectedType,
    datePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    error,
    canRegister,
    handleLoadMore,
    handleFilterChange,
    handlePresetChange,
    handleApplyCustomDates,
    handleRefresh,
  };
}
