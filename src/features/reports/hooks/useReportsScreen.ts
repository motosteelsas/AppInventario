import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import { useFeedback } from "@/context/FeedbackContext";
import {
  InventorySummaryKPIs,
  reportService,
} from "@/features/reports/services/reportService";
import {
  ProductInventoryItem,
  productService,
} from "@/features/products/services/productService";
import { inventoryService } from "@/features/inventory/services/inventoryService";

/**
 * Manages executive report KPIs, on-demand movements loading for PDF export,
 * and RBAC access validation.
 */
export function useReportsScreen() {
  const { role } = useAuth();
  const canViewReports = hasPermission(role, "reports:view");
  const { showToast } = useFeedback();

  const [kpis, setKpis] = useState<InventorySummaryKPIs | null>(null);
  const [products, setProducts] = useState<ProductInventoryItem[]>([]);
  const [movements, setMovements] = useState<any[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!canViewReports) {
      setIsLoading(false);
      return;
    }

    const loadData = async () => {
      try {
        setIsLoading(true);
        setErrorMessage(null);
        const [summary, prods] = await Promise.all([
          reportService.getInventorySummary(),
          productService.getProductsWithInventory(),
        ]);
        setKpis(summary);
        setProducts(prods);
      } catch (err: any) {
        console.error(err);
        setErrorMessage(err?.message || "Error al cargar datos para reportes.");
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [canViewReports]);

  const totalInventoryCost =
    Number(kpis?.total_value ?? 0) ||
    products.reduce(
      (sum, p) => sum + Number(p.quantity || 0) * Number(p.average_cost || 0),
      0
    );

  const totalSaleValue = products.reduce(
    (sum, p) => sum + Number(p.quantity || 0) * Number(p.sale_price || 0),
    0
  );

  const runExport = async (
    exportTask: () => Promise<void>,
    successMsg: string
  ) => {
    try {
      setIsExporting(true);
      setErrorMessage(null);
      await exportTask();
      showToast(successMsg, "success");
    } catch (err: any) {
      const msg = err?.message || "No se pudo generar el PDF.";
      setErrorMessage(msg);
      showToast(msg, "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportInventory = async () => {
    if (!kpis) return;
    await runExport(
      () => reportService.exportInventoryReportPDF(products, kpis),
      "Reporte PDF de existencias generado."
    );
  };

  const handleExportMovements = async () => {
    await runExport(async () => {
      const movs =
        movements !== null ? movements : await inventoryService.getMovements();
      if (movements === null) setMovements(movs);
      await reportService.exportMovementsReportPDF(movs);
    }, "Reporte PDF de movimientos generado.");
  };

  return {
    canViewReports,
    kpis,
    totalInventoryCost,
    totalSaleValue,
    isLoading,
    isExporting,
    errorMessage,
    handleExportInventory,
    handleExportMovements,
  };
}
