import React, { useState, useCallback } from "react";
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, ActivityIndicator, Image } from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { reportService, InventorySummaryKPIs } from "@/features/reports/services/reportService";
import {
  Boxes,
  Package,
  DollarSign,
  ArrowRightLeft,
  FileText,
  Users,
  LogOut,
  UserCheck,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  RotateCcw,
} from "lucide-react-native";
import { router, useFocusEffect } from "expo-router";

export default function SupervisorDashboardScreen() {
  const { profile, signOut } = useAuth();
  const [kpis, setKpis] = useState<InventorySummaryKPIs | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchKpis = async () => {
    try {
      const summary = await reportService.getInventorySummary();
      setKpis(summary);
    } catch (err) {
      console.error("Error al cargar KPIs de supervisión:", err);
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

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  return (
    <ScrollView
      className="flex-1 bg-brand-surface"
      contentContainerStyle={{ flexGrow: 1 }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={() => {
            setIsRefreshing(true);
            fetchKpis();
          }}
          colors={["#DC2626"]}
        />
      }
    >
      <View className="w-full max-w-7xl mx-auto p-4 md:p-8">
        {/* Indicadores Clave en Grid Web (4 columnas) */}
        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-4">
          Supervisión General de Inventario
        </Text>

        {isLoading ? (
          <View className="py-12 items-center bg-white rounded-2xl border border-brand-border mb-8">
            <ActivityIndicator color="#A16207" size="large" />
            <Text className="text-brand-gray text-xs mt-3">Consultando métricas en tiempo real...</Text>
          </View>
        ) : (
          <View className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">Productos Activos</Text>
                <View className="w-8 h-8 rounded-lg bg-amber-50 items-center justify-center">
                  <Package size={18} color="#A16207" />
                </View>
              </View>
              <Text className="text-3xl font-black text-brand-black">
                {kpis?.total_products || 0}
              </Text>
              <Text className="text-[11px] text-brand-gray mt-2">En monitoreo</Text>
            </View>

            <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">Unidades Totales</Text>
                <View className="w-8 h-8 rounded-lg bg-gray-100 items-center justify-center">
                  <Boxes size={18} color="#121212" />
                </View>
              </View>
              <Text className="text-3xl font-black text-brand-black">
                {Math.round(Number(kpis?.total_units || 0)).toLocaleString("es-CO")}
              </Text>
              <Text className="text-[11px] text-brand-gray mt-2">Disponibilidad total en bodega</Text>
            </View>

            <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">Valorización</Text>
                <View className="w-8 h-8 rounded-lg bg-emerald-50 items-center justify-center">
                  <DollarSign size={18} color="#16A34A" />
                </View>
              </View>
              <Text className="text-2xl font-black text-brand-black">
                {formatCurrency(Number(kpis?.total_value || 0))}
              </Text>
              <View className="self-start mt-2 px-2 py-0.5 rounded-md bg-emerald-50">
                <Text className="text-[10px] text-emerald-800 font-bold">Costo Promedio</Text>
              </View>
            </View>

            <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">Entradas / Salidas</Text>
                <View className="w-8 h-8 rounded-lg bg-gray-100 items-center justify-center">
                  <ArrowRightLeft size={18} color="#4B5563" />
                </View>
              </View>
              <View className="flex-row gap-2 mt-1">
                <View className="flex-1 bg-emerald-50 p-2 rounded-xl flex-row items-center">
                  <TrendingUp size={16} color="#059669" />
                  <Text className="text-sm font-black text-emerald-900 ml-1.5">{kpis?.recent_receipts_count || 0}</Text>
                </View>
                <View className="flex-1 bg-amber-50 p-2 rounded-xl flex-row items-center">
                  <TrendingDown size={16} color="#A16207" />
                  <Text className="text-sm font-black text-red-900 ml-1.5">{kpis?.recent_issues_count || 0}</Text>
                </View>
              </View>
              <Text className="text-[11px] text-brand-gray mt-2">Últimos 30 días</Text>
            </View>
          </View>
        )}

        {/* Módulos de Supervisión en Grid Web */}
        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-4">
          Accesos de Supervisión
        </Text>

        <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          <TouchableOpacity
            onPress={() => router.push("/products")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-amber-50 items-center justify-center mb-4">
                <Package size={24} color="#A16207" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Catálogo y Existencias</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Supervisión de stock, costos unitarios y consulta de productos (modo solo lectura).
              </Text>
            </View>
            <View className="flex-row items-center mt-5 text-yellow-700">
              <Text className="text-xs font-bold text-yellow-700 mr-1">Consultar existencias</Text>
              <ChevronRight size={16} color="#A16207" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/movements")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-gray-100 items-center justify-center mb-4">
                <ArrowRightLeft size={24} color="#121212" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Auditoría de Movimientos</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Historial completo con detalle por producto, responsable y comprobantes.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-brand-black mr-1">Ver kardex</Text>
              <ChevronRight size={16} color="#121212" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/reports")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-gray-100 items-center justify-center mb-4">
                <FileText size={24} color="#121212" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Reportes Ejecutivos PDF</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Exportar informes consolidados de valorización e inventario para auditoría.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-brand-black mr-1">Descargar reportes</Text>
              <ChevronRight size={16} color="#121212" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/users")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-gray-100 items-center justify-center mb-4">
                <Users size={24} color="#121212" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Personal de Bodega</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Gestión de cuentas para supervisores y operadores de bodega autorizados.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-brand-black mr-1">Administrar personal</Text>
              <ChevronRight size={16} color="#121212" />
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/returns" as any)}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-amber-50 items-center justify-center mb-4">
                <RotateCcw size={24} color="#A16207" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Control de Devoluciones</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Supervisión de devoluciones por plataforma y propietario (MotoSteel / Jhon).
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-yellow-700 mr-1">Consultar devoluciones</Text>
              <ChevronRight size={16} color="#A16207" />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}
