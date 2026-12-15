import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { reportService, InventorySummaryKPIs } from "@/features/reports/services/reportService";
import { productService, ProductInventoryItem } from "@/features/products/services/productService";
import { inventoryService } from "@/features/inventory/services/inventoryService";
import { useFeedback } from "@/context/FeedbackContext";
import {
  FileText,
  Download,
  Share2,
  Boxes,
  ArrowRightLeft,
  DollarSign,
  TrendingUp,
  CheckCircle2,
  Calendar,
  Tag,
} from "lucide-react-native";

export default function ReportsScreen() {
  const { showToast } = useFeedback();
  const [kpis, setKpis] = useState<InventorySummaryKPIs | null>(null);
  const [products, setProducts] = useState<ProductInventoryItem[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const [summary, prods, movs] = await Promise.all([
        reportService.getInventorySummary(),
        productService.getProductsWithInventory(),
        inventoryService.getMovements(),
      ]);
      setKpis(summary);
      setProducts(prods);
      setMovements(movs);
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err?.message || "Error al cargar datos para reportes.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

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

  const handleExportInventory = async () => {
    if (!kpis) return;
    try {
      setIsExporting(true);
      setErrorMessage(null);
      await reportService.exportInventoryReportPDF(products, kpis);
      showToast("Reporte PDF de existencias generado.", "success");
    } catch (err: any) {
      const msg = err?.message || "No se pudo generar el PDF.";
      setErrorMessage(msg);
      showToast(msg, "error");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMovements = async () => {
    try {
      setIsExporting(true);
      setErrorMessage(null);
      await reportService.exportMovementsReportPDF(movements);
      showToast("Reporte PDF de movimientos generado.", "success");
    } catch (err: any) {
      const msg = err?.message || "No se pudo generar el PDF.";
      setErrorMessage(msg);
      showToast(msg, "error");
    } finally {
      setIsExporting(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#A16207" />
        <Text className="text-brand-gray text-xs mt-3">Calculando reportes y valorización...</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-7xl mx-auto p-4 md:p-8">
      {/* Encabezado */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
        <Text className="text-xl font-black text-brand-black">
          Centro de Reportes y Documentos
        </Text>
        <Text className="text-brand-gray text-xs mt-1">
          Genere y exporte informes oficiales en formato PDF con la identidad de Moto Steel.
        </Text>
      </View>

      {errorMessage ? (
        <View className="bg-red-50 border border-red-200 p-3.5 rounded-xl mb-4">
          <Text className="text-red-700 text-xs font-medium">{errorMessage}</Text>
        </View>
      ) : null}

      {/* Tarjeta de Resumen Actual */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
        <Text className="text-sm font-bold text-brand-black uppercase tracking-wider mb-3">
          Resumen General de Existencias
        </Text>

        <View className="gap-2.5">
          <View className="flex-row items-center justify-between p-3 bg-gray-50 rounded-xl">
            <View className="flex-row items-center">
              <Boxes size={16} color="#A16207" />
              <Text className="text-brand-gray text-xs ml-2">Total de Productos Activos</Text>
            </View>
            <Text className="text-brand-black font-black text-sm">
              {kpis?.total_products || 0}
            </Text>
          </View>

          <View className="flex-row items-center justify-between p-3 bg-gray-50 rounded-xl">
            <View className="flex-row items-center">
              <TrendingUp size={16} color="#121212" />
              <Text className="text-brand-gray text-xs ml-2">Unidades Físicas en Bodega</Text>
            </View>
            <Text className="text-brand-black font-black text-sm">
              {Math.round(Number(kpis?.total_units || 0)).toLocaleString("es-CO")}
            </Text>
          </View>

          <View className="flex-row items-center justify-between p-3 bg-emerald-50 rounded-xl border border-emerald-200">
            <View className="flex-row items-center">
              <DollarSign size={16} color="#059669" />
              <Text className="text-emerald-950 text-xs ml-2 font-bold">Costo Total del Inventario</Text>
            </View>
            <Text className="text-emerald-700 font-black text-base">
              {formatCurrency(totalInventoryCost)}
            </Text>
          </View>

          <View className="flex-row items-center justify-between p-3 bg-amber-50 rounded-xl border border-amber-200">
            <View className="flex-row items-center">
              <Tag size={16} color="#A16207" />
              <Text className="text-brand-black text-xs ml-2 font-bold">Valor Total del Inventario (Venta)</Text>
            </View>
            <Text className="text-yellow-700 font-black text-base">
              {formatCurrency(totalSaleValue)}
            </Text>
          </View>
        </View>
      </View>

      {/* Opciones de Exportación PDF */}
      <Text className="text-sm font-bold text-brand-black uppercase tracking-wider mb-3">
        Documentos Disponibles para Exportación
      </Text>

      {/* Reporte 1: Existencias y Valorización */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-3">
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-10 h-10 rounded-xl bg-red-100 items-center justify-center mr-3">
              <FileText size={20} color="#A16207" />
            </View>
            <View className="flex-1">
              <Text className="text-brand-black font-bold text-base">
                Existencias Actuales y Valorización
              </Text>
              <Text className="text-brand-gray text-xs">
                Detalle producto por producto con costo promedio móvil y saldo
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleExportInventory}
          disabled={isExporting}
          className="mt-3 bg-brand-black py-3 rounded-xl flex-row items-center justify-center active:bg-neutral-800"
        >
          {isExporting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <Share2 size={16} color="#FFFFFF" />
              <Text className="text-white font-bold text-xs ml-2">
                Generar y Exportar PDF
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>

      {/* Reporte 2: Historial de Movimientos */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-6">
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-10 h-10 rounded-xl bg-gray-100 items-center justify-center mr-3">
              <ArrowRightLeft size={20} color="#121212" />
            </View>
            <View className="flex-1">
              <Text className="text-brand-black font-bold text-base">
                Historial de Movimientos (Kardex)
              </Text>
              <Text className="text-brand-gray text-xs">
                Entradas, salidas y ajustes con consecutivos, responsables y totales
              </Text>
            </View>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleExportMovements}
          disabled={isExporting}
          className="mt-3 bg-brand-black py-3 rounded-xl flex-row items-center justify-center active:bg-neutral-800"
        >
          {isExporting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <Share2 size={16} color="#FFFFFF" />
              <Text className="text-white font-bold text-xs ml-2">
                Generar y Exportar PDF
              </Text>
            </>
          )}
        </TouchableOpacity>
      </View>
      </View>
    </ScrollView>
  );
}
