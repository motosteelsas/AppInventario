import React from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { router, useSegments } from "expo-router";
import {
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  UserCheck,
} from "lucide-react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  APP_NAV_ITEMS,
  ROLE_DISPLAY_LABELS,
  canSeeAdminNavigation,
  getDashboardRouteForRole,
  isNavSegmentActive,
} from "@/constants/navigation";

export function WebHeader() {
  const { session, profile, role, signOut } = useAuth();
  const segments = useSegments();

  // Si no hay sesión o estamos en login/register, no mostrar el header
  if (!session || !profile || segments[0] === "(auth)") {
    return null;
  }

  const currentSegment = segments[0] || "";
  const canSeeAdminMenu = canSeeAdminNavigation(role);
  const dashboardRoute = getDashboardRouteForRole(role);
  const visibleItems = APP_NAV_ITEMS.filter(
    (item) => !item.adminOnly || canSeeAdminMenu
  );
  const dashboardActive = isNavSegmentActive(currentSegment, "dashboard");

  return (
    <View className="w-full bg-brand-black border-b border-neutral-800 shadow-md sticky top-0 z-50">
      <View className="w-full max-w-7xl mx-auto px-4 md:px-8 h-16 flex-row items-center justify-between">
        {/* Izquierda: Logotipo y Nombre */}
        <TouchableOpacity
          onPress={() => router.replace(dashboardRoute as any)}
          className="flex-row items-center gap-3 cursor-pointer group"
        >
          <View className="w-10 h-10 rounded-xl bg-neutral-900 border border-brand-gold/40 items-center justify-center shadow-sm overflow-hidden">
            <Image
              source={require("../../assets/icon.png")}
              style={{ width: 28, height: 28 }}
              resizeMode="contain"
            />
          </View>
          <View>
            <Text className="text-white font-black text-base tracking-wider">
              MOTO STEEL
            </Text>
            <Text className="text-neutral-400 text-[10px] uppercase tracking-widest font-semibold">
              Inventario
            </Text>
          </View>
        </TouchableOpacity>

        {/* Centro: Navegación de Módulos */}
        <View className="hidden md:flex flex-row items-center gap-1">
          {canSeeAdminMenu && (
            <TouchableOpacity
              onPress={() => router.replace(dashboardRoute as any)}
              className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                dashboardActive
                  ? "bg-neutral-800 text-brand-gold border border-brand-gold/30"
                  : "hover:bg-neutral-900"
              }`}
            >
              <LayoutDashboard
                size={16}
                color={dashboardActive ? "#EAD32D" : "#9CA3AF"}
              />
              <Text
                className={`text-xs font-bold ml-2 ${
                  dashboardActive ? "text-brand-gold" : "text-neutral-300"
                }`}
              >
                Inicio
              </Text>
            </TouchableOpacity>
          )}

          {visibleItems.map(({ segment, route, webLabel, Icon }) => {
            const active = isNavSegmentActive(currentSegment, segment);
            return (
              <TouchableOpacity
                key={segment}
                onPress={() => router.push(route as any)}
                className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                  active
                    ? "bg-neutral-800 border border-brand-gold/30"
                    : "hover:bg-neutral-900"
                }`}
              >
                <Icon size={16} color={active ? "#EAD32D" : "#9CA3AF"} />
                <Text
                  className={`text-xs font-bold ml-2 ${
                    active ? "text-brand-gold" : "text-neutral-300"
                  }`}
                >
                  {webLabel}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Derecha: Perfil del Usuario y Salir */}
        <View className="flex-row items-center gap-3">
          <View className="items-end hidden sm:flex">
            <Text className="text-white font-bold text-xs">
              {profile.full_name || "Usuario"}
            </Text>
            <View className="flex-row items-center mt-0.5">
              {role === "admin" && (
                <ShieldCheck size={11} color="#EAD32D" className="mr-1" />
              )}
              {role === "supervisor" && (
                <UserCheck size={11} color="#EAD32D" className="mr-1" />
              )}
              <Text className="text-brand-gold text-[10px] font-bold uppercase tracking-wider">
                {role ? ROLE_DISPLAY_LABELS[role] : "Bodega"}
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={signOut}
            accessibilityLabel="Cerrar Sesión"
            testID="header-logout-btn"
            className="w-9 h-9 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 items-center justify-center transition-all cursor-pointer"
          >
            <LogOut size={16} color="#E5E7EB" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}
