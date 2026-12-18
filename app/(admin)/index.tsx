import React from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  ArrowRightLeft,
  Boxes,
  ChevronRight,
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

const ADMIN_MODULES = [
  {
    title: "Catálogo de Productos",
    description:
      "Gestión centralizada de nombres, descripciones, estado activo/inactivo y consulta detallada de existencias.",
    actionLabel: "Administrar catálogo",
    route: "/products",
    icon: <Package size={24} color="#A16207" />,
    iconBgClass: "bg-amber-50",
    accent: "gold" as const,
  },
  {
    title: "Movimientos de Inventario",
    description:
      "Auditoría completa de recepciones, salidas y ajustes con trazabilidad de usuario y justificaciones.",
    actionLabel: "Ver kardex general",
    route: "/movements",
    icon: <ArrowRightLeft size={24} color="#121212" />,
    iconBgClass: "bg-gray-100",
    accent: "dark" as const,
  },
  {
    title: "Informes y Reportes PDF",
    description:
      "Generación y exportación de reportes ejecutivos de valorización, movimientos y stock para Moto Steel.",
    actionLabel: "Generar reportes",
    route: "/reports",
    icon: <FileText size={24} color="#121212" />,
    iconBgClass: "bg-gray-100",
    accent: "dark" as const,
  },
  {
    title: "Gestión de Usuarios y Roles",
    description:
      "Creación y control de cuentas para Administradores, Supervisores y Personal de Bodega con RBAC estricto.",
    actionLabel: "Gestionar personal",
    route: "/users",
    icon: <Users size={24} color="#121212" />,
    iconBgClass: "bg-gray-100",
    accent: "dark" as const,
  },
  {
    title: "Devoluciones",
    description:
      "Control por plataforma y propietario (MotoSteel o Jhon) con reingreso y estados.",
    actionLabel: "Gestionar devoluciones",
    route: "/returns",
    icon: <RotateCcw size={24} color="#A16207" />,
    iconBgClass: "bg-amber-50",
    accent: "gold" as const,
  },
];

export default function AdminDashboardScreen() {
  const { kpis, isLoading, isRefreshing, handleRefresh } =
    useDashboardKpis("Error al cargar KPIs:");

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
          Indicadores Clave del Inventario
        </Text>

        {isLoading ? (
          <View className="py-12 items-center bg-white rounded-2xl border border-brand-border mb-8">
            <ActivityIndicator color="#A16207" size="large" />
            <Text className="text-brand-gray text-xs mt-3">
              Calculando existencias y valorización ponderada...
            </Text>
          </View>
        ) : (
          <DashboardKpisGrid kpis={kpis} variant="admin" />
        )}

        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-4">
          Módulos y Gestión del Sistema
        </Text>

        <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
          {ADMIN_MODULES.map((mod) => (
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

          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=receipt")}
            className="flex-col justify-between p-6 bg-brand-black rounded-2xl shadow-md cursor-pointer hover:bg-neutral-800 transition-all md:col-span-2"
          >
            <View>
              <View className="flex-row items-center mb-3">
                <View className="w-8 h-8 rounded-lg bg-red-600 items-center justify-center mr-2">
                  <Boxes size={18} color="#FFFFFF" />
                </View>
                <Text className="text-white font-bold text-base">
                  Operaciones Directas de Bodega
                </Text>
              </View>
              <Text className="text-gray-300 text-xs leading-relaxed max-w-xl">
                Acceso para recepcionar mercancía, despachar productos o
                ejecutar ajustes de inventario con recálculo automático de costo
                promedio ponderado.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-yellow-700 mr-1">
                Registrar movimiento ahora
              </Text>
              <ChevronRight size={16} color="#A16207" />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}
