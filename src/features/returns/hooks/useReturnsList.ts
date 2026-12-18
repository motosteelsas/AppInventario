import { useState, useCallback, useMemo, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import {
  ReturnRecord,
  returnService,
} from "@/features/returns/services/returnService";
import { ReturnOwner, ReturnPlatform, ReturnStatus } from "@/types/database";
import {
  DateRangePreset,
  getColombiaDateRangeBounds,
} from "@/utils/dateFormat";
import { useDebouncedScheduler } from "@/hooks/useDebouncedCallback";

export const RETURNS_PAGE_SIZE = 25;

export interface ReturnsSummary {
  total: number;
  motoSteelCount: number;
  jhonCount: number;
  pendingCount: number;
}

interface ReturnsFetchOverrides {
  owner?: ReturnOwner | "all";
  platform?: ReturnPlatform | "all";
  status?: ReturnStatus | "all";
  query?: string;
  preset?: DateRangePreset;
  customStart?: string;
  customEnd?: string;
  append?: boolean;
  offset?: number;
}

/**
 * Manages returns list fetching, single-trigger filtering, debounced text search,
 * pagination, summary counters, and RBAC create permissions.
 */
export function useReturnsList() {
  const { role } = useAuth();
  const [returnsList, setReturnsList] = useState<ReturnRecord[]>([]);
  const [ownerFilter, setOwnerFilter] = useState<ReturnOwner | "all">("all");
  const [platformFilter, setPlatformFilter] = useState<ReturnPlatform | "all">(
    "all"
  );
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

  const { schedule: scheduleSearch, cancel: cancelSearch } =
    useDebouncedScheduler(280);
  const requestSeqRef = useRef(0);
  const filtersRef = useRef({
    ownerFilter,
    platformFilter,
    statusFilter,
    search,
    datePreset,
    customStart,
    customEnd,
  });
  filtersRef.current = {
    ownerFilter,
    platformFilter,
    statusFilter,
    search,
    datePreset,
    customStart,
    customEnd,
  };

  const canCreate = hasPermission(role, "returns:operate");

  const fetchReturns = async (overrides: ReturnsFetchOverrides = {}) => {
    const current = filtersRef.current;
    const owner = overrides.owner ?? current.ownerFilter;
    const platform = overrides.platform ?? current.platformFilter;
    const status = overrides.status ?? current.statusFilter;
    const query = overrides.query ?? current.search;
    const preset = overrides.preset ?? current.datePreset;
    const cStart = overrides.customStart ?? current.customStart;
    const cEnd = overrides.customEnd ?? current.customEnd;
    const append = overrides.append ?? false;
    const offsetOverride = overrides.offset ?? 0;

    const requestId = ++requestSeqRef.current;

    try {
      setErrorMessage(null);
      const { startDate, endDate } = getColombiaDateRangeBounds(
        preset,
        cStart,
        cEnd
      );
      const requestOffset = append ? offsetOverride : 0;
      const data = await returnService.getReturns({
        owner,
        platform,
        status,
        search: query,
        startDate,
        endDate,
        limit: RETURNS_PAGE_SIZE,
        offset: requestOffset,
      });

      if (requestId !== requestSeqRef.current) return;

      if (append) {
        setReturnsList((prev) => {
          const seen = new Set(prev.map((r) => r.id));
          return [...prev, ...data.filter((r) => !seen.has(r.id))];
        });
      } else {
        setReturnsList(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === RETURNS_PAGE_SIZE);
    } catch (err: any) {
      if (requestId === requestSeqRef.current) {
        setErrorMessage(err?.message || "Error al consultar las devoluciones.");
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
      fetchReturns();
    }, [])
  );

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchReturns({ append: true, offset: nextOffset });
  };

  const summary: ReturnsSummary = useMemo(() => {
    const total = returnsList.length;
    const motoSteelCount = returnsList.filter(
      (r) => r.owner === "MotoSteel"
    ).length;
    const jhonCount = returnsList.filter((r) => r.owner === "Jhon").length;
    const pendingCount = returnsList.filter(
      (r) => r.status === "pending"
    ).length;
    return { total, motoSteelCount, jhonCount, pendingCount };
  }, [returnsList]);

  const handleOwnerFilterChange = (owner: ReturnOwner | "all") => {
    cancelSearch();
    setOwnerFilter(owner);
    fetchReturns({ owner });
  };

  const handlePlatformFilterChange = (platform: ReturnPlatform | "all") => {
    cancelSearch();
    setPlatformFilter(platform);
    fetchReturns({ platform });
  };

  const handleStatusFilterChange = (status: ReturnStatus | "all") => {
    cancelSearch();
    setStatusFilter(status);
    fetchReturns({ status });
  };

  const handleSearchChange = (text: string) => {
    setSearch(text);
    if (!text.trim()) {
      cancelSearch();
      fetchReturns({ query: text });
      return;
    }
    scheduleSearch(() => fetchReturns({ query: text }));
  };

  const handleSelectDatePreset = (nextPreset: DateRangePreset) => {
    cancelSearch();
    setDatePreset(nextPreset);
    if (nextPreset !== "custom") {
      setIsLoading(true);
      fetchReturns({ preset: nextPreset });
    }
  };

  const handleApplyCustomDates = () => {
    cancelSearch();
    setIsLoading(true);
    fetchReturns({
      preset: "custom",
      customStart,
      customEnd,
    });
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchReturns();
  };

  return {
    returnsList,
    ownerFilter,
    setOwnerFilter: handleOwnerFilterChange,
    platformFilter,
    setPlatformFilter: handlePlatformFilterChange,
    statusFilter,
    setStatusFilter: handleStatusFilterChange,
    datePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    search,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    errorMessage,
    canCreate,
    summary,
    handleLoadMore,
    handleSearchChange,
    handleSelectDatePreset,
    handleApplyCustomDates,
    handleRefresh,
  };
}
