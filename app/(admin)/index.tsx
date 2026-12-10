import React, { useState, useCallback } from "react";
import { View, Text, TouchableOpacity, ScrollView, RefreshControl, ActivityIndicator, Image } from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { reportService, InventorySummaryKPIs } from "@/features/reports/services/reportService";
import {
  ShieldCheck,
  LogOut,
  Users,
  Package,
  ArrowRightLeft,
  FileText,
  Boxes,
  DollarSign,
  TrendingDown,
  TrendingUp,
  ChevronRight,
  RotateCcw,
} from "lucide-react-native";
import { router, useFocusEffect } from "expo-router";

export default function AdminDashboardScreen() {
  const { profile, signOut } = useAuth();
  const [kpis, setKpis] = useState<InventorySummaryKPIs | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchKpis = async () => {
    try {
      const summary = await reportService.getInventorySummary();
      setKpis(summary);
    } catch (err) {
      console.error("Error al cargar KPIs:", err);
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
        {/* Indicadores Clave en Grid Web (4 columnas en escritorio) */}
        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-4">
          Indicadores Clave del Inventario
        </Text>

        {isLoading ? (
          <View className="py-12 items-center bg-white rounded-2xl border border-brand-border mb-8">
            <ActivityIndicator color="#A16207" size="large" />
            <Text className="text-brand-gray text-xs mt-3">Calculando existencias y valorización ponderada...</Text>
          </View>
        ) : (
          <View className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {/* KPI 1: Productos Activos */}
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
              <Text className="text-[11px] text-brand-gray mt-2">Catálogo registrado</Text>
            </View>

            {/* KPI 2: Unidades Físicas */}
            <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">Unidades Físicas</Text>
                <View className="w-8 h-8 rounded-lg bg-gray-100 items-center justify-center">
                  <Boxes size={18} color="#121212" />
                </View>
              </View>
              <Text className="text-3xl font-black text-brand-black">
                {Math.round(Number(kpis?.total_units || 0)).toLocaleString("es-CO")}
              </Text>
              <Text className="text-[11px] text-brand-gray mt-2">Stock disponible en bodega</Text>
            </View>

            {/* KPI 3: Valor Total Inventario */}
            <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">Valorización Total</Text>
                <View className="w-8 h-8 rounded-lg bg-emerald-50 items-center justify-center">
                  <DollarSign size={18} color="#16A34A" />
                </View>
              </View>
              <Text className="text-2xl font-black text-brand-black">
                {formatCurrency(Number(kpis?.total_value || 0))}
              </Text>
              <View className="self-start mt-2 px-2 py-0.5 rounded-md bg-emerald-50">
                <Text className="text-[10px] text-emerald-800 font-bold">Costo Promedio Ponderado</Text>
              </View>
            </View>

            {/* KPI 4: Flujo Mensual */}
            <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm flex-col justify-between">
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-brand-gray text-xs font-bold uppercase tracking-wider">Flujo Mensual</Text>
                <View className="w-8 h-8 rounded-lg bg-gray-100 items-center justify-center">
                  <ArrowRightLeft size={18} color="#4B5563" />
                </View>
              </View>
              <View className="flex-row gap-2 mt-1">
                <View className="flex-1 bg-emerald-50 p-2 rounded-xl border border-emerald-100 flex-row items-center">
                  <TrendingUp size={16} color="#059669" />
                  <View className="ml-1.5">
                    <Text className="text-[10px] text-emerald-800 font-bold">Entradas</Text>
                    <Text className="text-sm font-black text-emerald-900">{kpis?.recent_receipts_count || 0}</Text>
                  </View>
                </View>
                <View className="flex-1 bg-amber-50 p-2 rounded-xl border border-amber-200 flex-row items-center">
                  <TrendingDown size={16} color="#A16207" />
                  <View className="ml-1.5">
                    <Text className="text-[10px] text-red-800 font-bold">Salidas</Text>
                    <Text className="text-sm font-black text-red-900">{kpis?.recent_issues_count || 0}</Text>
                  </View>
                </View>
              </View>
              <Text className="text-[11px] text-brand-gray mt-2">Transacciones últimos 30 días</Text>
            </View>
          </View>
        )}

        {/* Módulos Principales en Grid Web (3 columnas) */}
        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-4">
          Módulos y Gestión del Sistema
        </Text>

        <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {/* Módulo: Catálogo de Productos */}
          <TouchableOpacity
            onPress={() => router.push("/products")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-amber-50 items-center justify-center mb-4">
                <Package size={24} color="#A16207" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Catálogo de Productos</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Gestión centralizada de nombres, descripciones, estado activo/inactivo y consulta detallada de existencias.
              </Text>
            </View>
            <View className="flex-row items-center mt-5 text-yellow-700">
              <Text className="text-xs font-bold text-yellow-700 mr-1">Administrar catálogo</Text>
              <ChevronRight size={16} color="#A16207" />
            </View>
          </TouchableOpacity>

          {/* Módulo: Movimientos de Inventario */}
          <TouchableOpacity
            onPress={() => router.push("/movements")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-gray-100 items-center justify-center mb-4">
                <ArrowRightLeft size={24} color="#121212" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Movimientos de Inventario</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Auditoría completa de recepciones, salidas y ajustes con trazabilidad de usuario y justificaciones.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-brand-black mr-1">Ver kardex general</Text>
              <ChevronRight size={16} color="#121212" />
            </View>
          </TouchableOpacity>

          {/* Módulo: Informes y Reportes PDF */}
          <TouchableOpacity
            onPress={() => router.push("/reports")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-gray-100 items-center justify-center mb-4">
                <FileText size={24} color="#121212" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Informes y Reportes PDF</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Generación y exportación de reportes ejecutivos de valorización, movimientos y stock para Moto Steel.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-brand-black mr-1">Generar reportes</Text>
              <ChevronRight size={16} color="#121212" />
            </View>
          </TouchableOpacity>

          {/* Módulo: Gestión de Usuarios */}
          <TouchableOpacity
            onPress={() => router.push("/users")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-gray-100 items-center justify-center mb-4">
                <Users size={24} color="#121212" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Gestión de Usuarios y Roles</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Creación y control de cuentas para Administradores, Supervisores y Personal de Bodega con RBAC estricto.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-brand-black mr-1">Gestionar personal</Text>
              <ChevronRight size={16} color="#121212" />
            </View>
          </TouchableOpacity>

          {/* Módulo: Devoluciones */}
          <TouchableOpacity
            onPress={() => router.push("/returns" as any)}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-amber-50 items-center justify-center mb-4">
                <RotateCcw size={24} color="#A16207" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Devoluciones</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Control por plataforma y propietario (MotoSteel o Jhon) con reingreso y estados.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-yellow-700 mr-1">Gestionar devoluciones</Text>
              <ChevronRight size={16} color="#A16207" />
            </View>
          </TouchableOpacity>

          {/* Módulo: Registro Rápido de Movimientos */}
          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=receipt")}
            className="flex-col justify-between p-6 bg-brand-black rounded-2xl shadow-md cursor-pointer hover:bg-neutral-800 transition-all md:col-span-2"
          >
            <View>
              <View className="flex-row items-center mb-3">
                <View className="w-8 h-8 rounded-lg bg-red-600 items-center justify-center mr-2">
                  <Boxes size={18} color="#FFFFFF" />
                </View>
                <Text className="text-white font-bold text-base">Operaciones Directas de Bodega</Text>
              </View>
              <Text className="text-gray-300 text-xs leading-relaxed max-w-xl">
                Acceso para recepcionar mercancía, despachar productos o ejecutar ajustes de inventario con recálculo automático de costo promedio ponderado.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-yellow-700 mr-1">Registrar movimiento ahora</Text>
              <ChevronRight size={16} color="#A16207" />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}
