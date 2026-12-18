import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import {
  ArrowRightLeft,
  Boxes,
  ChevronRight,
  DollarSign,
  Package,
  TrendingDown,
  TrendingUp,
} from "lucide-react-native";
import { InventorySummaryKPIs } from "@/features/reports/services/reportService";
import { formatCopCurrency } from "@/utils/currencyFormat";

interface DashboardKpisGridProps {
  kpis: InventorySummaryKPIs | null;
  variant: "admin" | "supervisor";
}

/** Shared 4-card inventory KPI grid for Admin and Supervisor dashboards. */
export function DashboardKpisGrid({ kpis, variant }: DashboardKpisGridProps) {
  const isAdmin = variant === "admin";

  return (
    <View className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">
            Productos Activos
          </Text>
          <View className="w-8 h-8 rounded-lg bg-amber-50 items-center justify-center">
            <Package size={18} color="#A16207" />
          </View>
        </View>
        <Text className="text-3xl font-black text-brand-black">
          {kpis?.total_products || 0}
        </Text>
        <Text className="text-[11px] text-brand-gray mt-2">
          {isAdmin ? "Catálogo registrado" : "En monitoreo"}
        </Text>
      </View>

      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">
            {isAdmin ? "Unidades Físicas" : "Unidades Totales"}
          </Text>
          <View className="w-8 h-8 rounded-lg bg-gray-100 items-center justify-center">
            <Boxes size={18} color="#121212" />
          </View>
        </View>
        <Text className="text-3xl font-black text-brand-black">
          {Math.round(Number(kpis?.total_units || 0)).toLocaleString("es-CO")}
        </Text>
        <Text className="text-[11px] text-brand-gray mt-2">
          {isAdmin
            ? "Stock disponible en bodega"
            : "Disponibilidad total en bodega"}
        </Text>
      </View>

      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">
            {isAdmin ? "Valorización Total" : "Valorización"}
          </Text>
          <View className="w-8 h-8 rounded-lg bg-emerald-50 items-center justify-center">
            <DollarSign size={18} color="#16A34A" />
          </View>
        </View>
        <Text className="text-2xl font-black text-brand-black">
          {formatCopCurrency(Number(kpis?.total_value || 0))}
        </Text>
        <View className="self-start mt-2 px-2 py-0.5 rounded-md bg-emerald-50">
          <Text className="text-[10px] text-emerald-800 font-bold">
            {isAdmin ? "Costo Promedio Ponderado" : "Costo Promedio"}
          </Text>
        </View>
      </View>

      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">
            {isAdmin ? "Flujo Mensual" : "Entradas / Salidas"}
          </Text>
          <View className="w-8 h-8 rounded-lg bg-gray-100 items-center justify-center">
            <ArrowRightLeft size={18} color="#4B5563" />
          </View>
        </View>
        <View className="flex-row gap-2 mt-1">
          <View className="flex-1 bg-emerald-50 p-2 rounded-xl border border-emerald-100 flex-row items-center">
            <TrendingUp size={16} color="#059669" />
            {isAdmin ? (
              <View className="ml-1.5">
                <Text className="text-[10px] text-emerald-800 font-bold">
                  Entradas
                </Text>
                <Text className="text-sm font-black text-emerald-900">
                  {kpis?.recent_receipts_count || 0}
                </Text>
              </View>
            ) : (
              <Text className="text-sm font-black text-emerald-900 ml-1.5">
                {kpis?.recent_receipts_count || 0}
              </Text>
            )}
          </View>
          <View className="flex-1 bg-amber-50 p-2 rounded-xl border border-amber-200 flex-row items-center">
            <TrendingDown size={16} color="#A16207" />
            {isAdmin ? (
              <View className="ml-1.5">
                <Text className="text-[10px] text-red-800 font-bold">
                  Salidas
                </Text>
                <Text className="text-sm font-black text-red-900">
                  {kpis?.recent_issues_count || 0}
                </Text>
              </View>
            ) : (
              <Text className="text-sm font-black text-red-900 ml-1.5">
                {kpis?.recent_issues_count || 0}
              </Text>
            )}
          </View>
        </View>
        <Text className="text-[11px] text-brand-gray mt-2">
          {isAdmin ? "Transacciones últimos 30 días" : "Últimos 30 días"}
        </Text>
      </View>
    </View>
  );
}

interface DashboardModuleCardProps {
  title: string;
  description: string;
  actionLabel: string;
  icon: React.ReactNode;
  iconBgClass: string;
  accent?: "gold" | "dark";
  onPress: () => void;
}

/** Navigation card for dashboard modules grid. */
export function DashboardModuleCard({
  title,
  description,
  actionLabel,
  icon,
  iconBgClass,
  accent = "dark",
  onPress,
}: DashboardModuleCardProps) {
  const isGold = accent === "gold";
  return (
    <TouchableOpacity
      onPress={onPress}
      className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
    >
      <View>
        <View
          className={`w-12 h-12 rounded-xl ${iconBgClass} items-center justify-center mb-4`}
        >
          {icon}
        </View>
        <Text className="text-brand-black font-bold text-lg mb-1">{title}</Text>
        <Text className="text-brand-gray text-xs leading-relaxed">
          {description}
        </Text>
      </View>
      <View className="flex-row items-center mt-5">
        <Text
          className={`text-xs font-bold mr-1 ${
            isGold ? "text-yellow-700" : "text-brand-black"
          }`}
        >
          {actionLabel}
        </Text>
        <ChevronRight size={16} color={isGold ? "#A16207" : "#121212"} />
      </View>
    </TouchableOpacity>
  );
}
