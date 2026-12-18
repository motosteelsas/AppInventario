import { useState, useCallback } from "react";
import { useFocusEffect } from "expo-router";
import {
  InventorySummaryKPIs,
  reportService,
} from "@/features/reports/services/reportService";

/** Shared KPI loader and pull-to-refresh hook for Admin and Supervisor dashboards. */
export function useDashboardKpis(errorLabel = "Error al cargar KPIs:") {
  const [kpis, setKpis] = useState<InventorySummaryKPIs | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchKpis = async () => {
    try {
      const summary = await reportService.getInventorySummary();
      setKpis(summary);
    } catch (err) {
      console.error(errorLabel, err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchKpis();
    }, [])
  );

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchKpis();
  };

  return { kpis, isLoading, isRefreshing, handleRefresh };
}
