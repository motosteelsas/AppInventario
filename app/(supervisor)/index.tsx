import React from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  ArrowRightLeft,
  FileText,
  Package,
  RotateCcw,
  Users,
} from "lucide-react-native";
import { useDashboardKpis } from "@/features/reports/hooks/useDashboardKpis";
import {
  DashboardKpisGrid,
  DashboardModuleCard,
} from "@/features/reports/components/DashboardComponents";

const SUPERVISOR_MODULES = [
  {
    title: "Catálogo y Existencias",
    description:
      "Creación, edición y control de productos, costos unitarios y existencias (sin eliminación).",
    actionLabel: "Gestionar productos",
    route: "/products",
    icon: <Package size={24} color="#A16207" />,
    iconBgClass: "bg-amber-50",
    accent: "gold" as const,
  },
  {
    title: "Movimientos de Inventario",
    description:
      "Registro de entradas, salidas, ajustes y traslados, con auditoría completa del kardex (sin anulación).",
    actionLabel: "Ver y registrar movimientos",
    route: "/movements",
    icon: <ArrowRightLeft size={24} color="#121212" />,
    iconBgClass: "bg-gray-100",
    accent: "dark" as const,
  },
  {
    title: "Reportes Ejecutivos PDF",
    description:
      "Exportar informes consolidados de valorización e inventario para auditoría.",
    actionLabel: "Descargar reportes",
    route: "/reports",
    icon: <FileText size={24} color="#121212" />,
    iconBgClass: "bg-gray-100",
    accent: "dark" as const,
  },
  {
    title: "Personal y Auditoría",
    description:
      "Consulta de perfiles, historial de actividad por empleado y bitácora de auditoría (solo lectura).",
    actionLabel: "Consultar personal",
    route: "/users",
    icon: <Users size={24} color="#121212" />,
    iconBgClass: "bg-gray-100",
    accent: "dark" as const,
  },
  {
    title: "Control de Devoluciones",
    description:
      "Registro, edición de estado y control de devoluciones por plataforma y propietario (MotoSteel / Jhon).",
    actionLabel: "Gestionar devoluciones",
    route: "/returns",
    icon: <RotateCcw size={24} color="#A16207" />,
    iconBgClass: "bg-amber-50",
    accent: "gold" as const,
  },
];

export default function SupervisorDashboardScreen() {
  const { kpis, isLoading, isRefreshing, handleRefresh } =
    useDashboardKpis("Error al cargar KPIs de supervisión:");

  return (
    <ScrollView
      className="flex-1 bg-brand-surface"
      contentContainerStyle={{ flexGrow: 1 }}
      refreshControl={
        <RefreshControl
          refreshing={isRefreshing}
          onRefresh={handleRefresh}
          colors={["#DC2626"]}
        />
      }
    >
      <View className="w-full max-w-7xl mx-auto p-4 md:p-8">
        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-4">
          Supervisión General de Inventario
        </Text>

        {isLoading ? (
          <View className="py-12 items-center bg-white rounded-2xl border border-brand-border mb-8">
            <ActivityIndicator color="#A16207" size="large" />
            <Text className="text-brand-gray text-xs mt-3">
              Consultando métricas en tiempo real...
            </Text>
          </View>
        ) : (
          <DashboardKpisGrid kpis={kpis} variant="supervisor" />
        )}

        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-4">
          Accesos de Supervisión
        </Text>

        <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {SUPERVISOR_MODULES.map((mod) => (
            <DashboardModuleCard
              key={mod.route}
              title={mod.title}
              description={mod.description}
              actionLabel={mod.actionLabel}
              icon={mod.icon}
              iconBgClass={mod.iconBgClass}
              accent={mod.accent}
              onPress={() => router.push(mod.route as any)}
            />
          ))}
        </View>
      </View>
    </ScrollView>
  );
}
