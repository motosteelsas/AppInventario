import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { Boxes, DollarSign, Share2, Tag, TrendingUp } from "lucide-react-native";
import { InventorySummaryKPIs } from "@/features/reports/services/reportService";
import { formatCopCurrency } from "@/utils/currencyFormat";

interface ReportsSummaryCardProps {
  kpis: InventorySummaryKPIs | null;
  totalInventoryCost: number;
  totalSaleValue: number;
}

/** Executive summary rows displaying active products, physical units, total cost, and total sale value. */
export function ReportsSummaryCard({
  kpis,
  totalInventoryCost,
  totalSaleValue,
}: ReportsSummaryCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <Text className="text-sm font-bold text-brand-black uppercase tracking-wider mb-3">
        Resumen General de Existencias
      </Text>

      <View className="gap-2.5">
        <View className="flex-row items-center justify-between p-3 bg-gray-50 rounded-xl">
          <View className="flex-row items-center">
            <Boxes size={16} color="#A16207" />
            <Text className="text-brand-gray text-xs ml-2">
              Total de Productos Activos
            </Text>
          </View>
          <Text className="text-brand-black font-black text-sm">
            {kpis?.total_products || 0}
          </Text>
        </View>

        <View className="flex-row items-center justify-between p-3 bg-gray-50 rounded-xl">
          <View className="flex-row items-center">
            <TrendingUp size={16} color="#121212" />
            <Text className="text-brand-gray text-xs ml-2">
              Unidades Físicas en Bodega
            </Text>
          </View>
          <Text className="text-brand-black font-black text-sm">
            {Math.round(Number(kpis?.total_units || 0)).toLocaleString("es-CO")}
          </Text>
        </View>

        <View className="flex-row items-center justify-between p-3 bg-emerald-50 rounded-xl border border-emerald-200">
          <View className="flex-row items-center">
            <DollarSign size={16} color="#059669" />
            <Text className="text-emerald-950 text-xs ml-2 font-bold">
              Costo Total del Inventario
            </Text>
          </View>
          <Text className="text-emerald-700 font-black text-base">
            {formatCopCurrency(totalInventoryCost)}
          </Text>
        </View>

        <View className="flex-row items-center justify-between p-3 bg-amber-50 rounded-xl border border-amber-200">
          <View className="flex-row items-center">
            <Tag size={16} color="#A16207" />
            <Text className="text-brand-black text-xs ml-2 font-bold">
              Valor Total del Inventario (Venta)
            </Text>
          </View>
          <Text className="text-yellow-700 font-black text-base">
            {formatCopCurrency(totalSaleValue)}
          </Text>
        </View>
      </View>
    </View>
  );
}

interface ReportExportCardProps {
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  iconBgClass: string;
  isExporting: boolean;
  onExport: () => void;
  containerClassName?: string;
}

/** Reusable PDF report export card with loading indicator. */
export function ReportExportCard({
  title,
  subtitle,
  icon,
  iconBgClass,
  isExporting,
  onExport,
  containerClassName = "mb-3",
}: ReportExportCardProps) {
  return (
    <View
      className={`bg-white p-5 rounded-2xl border border-brand-border shadow-sm ${containerClassName}`}
    >
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center flex-1 mr-2">
          <View
            className={`w-10 h-10 rounded-xl ${iconBgClass} items-center justify-center mr-3`}
          >
            {icon}
          </View>
          <View className="flex-1">
            <Text className="text-brand-black font-bold text-base">
              {title}
            </Text>
            <Text className="text-brand-gray text-xs">{subtitle}</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        onPress={onExport}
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
  );
}
