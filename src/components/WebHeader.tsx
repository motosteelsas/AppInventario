import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { router, useSegments } from "expo-router";
import {
  Package,
  ArrowRightLeft,
  Boxes,
  FileText,
  Users,
  LogOut,
  LayoutDashboard,
  ShieldCheck,
  UserCheck,
  RotateCcw,
} from "lucide-react-native";

export function WebHeader() {
  const { session, profile, role, signOut } = useAuth();
  const segments = useSegments();

  // Si no hay sesión o estamos en login/register, no mostrar el header
  if (!session || !profile || segments[0] === "(auth)") {
    return null;
  }

  const currentSegment = segments[0] || "";

  const getDashboardRoute = () => {
    if (role === "admin") return "/(admin)";
    if (role === "supervisor") return "/(supervisor)";
    return "/(warehouse)";
  };

  const isActive = (route: string) => {
    if (route === "dashboard") {
      return (
        !currentSegment ||
        currentSegment === "(admin)" ||
        currentSegment === "(supervisor)" ||
        currentSegment === "(warehouse)"
      );
    }
    return currentSegment === route;
  };

  return (
    <View className="w-full bg-brand-black border-b border-neutral-800 shadow-md sticky top-0 z-50">
      <View className="w-full max-w-7xl mx-auto px-4 md:px-8 h-16 flex-row items-center justify-between">
        {/* Izquierda: Logotipo y Nombre */}
        <TouchableOpacity
          onPress={() => router.replace(getDashboardRoute() as any)}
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
          {/* Dashboard */}
          <TouchableOpacity
            onPress={() => router.replace(getDashboardRoute() as any)}
            className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              isActive("dashboard")
                ? "bg-neutral-800 text-brand-gold border border-brand-gold/30"
                : "hover:bg-neutral-900"
            }`}
          >
            <LayoutDashboard
              size={16}
              color={isActive("dashboard") ? "#EAD32D" : "#9CA3AF"}
            />
            <Text
              className={`text-xs font-bold ml-2 ${
                isActive("dashboard") ? "text-brand-gold" : "text-neutral-300"
              }`}
            >
              Inicio
            </Text>
          </TouchableOpacity>

          {/* Catálogo de Productos */}
          <TouchableOpacity
            onPress={() => router.push("/products")}
            className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              isActive("products")
                ? "bg-neutral-800 border border-brand-gold/30"
                : "hover:bg-neutral-900"
            }`}
          >
            <Package
              size={16}
              color={isActive("products") ? "#EAD32D" : "#9CA3AF"}
            />
            <Text
              className={`text-xs font-bold ml-2 ${
                isActive("products") ? "text-brand-gold" : "text-neutral-300"
              }`}
            >
              Productos
            </Text>
          </TouchableOpacity>

          {/* Movimientos */}
          <TouchableOpacity
            onPress={() => router.push("/movements")}
            className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              isActive("movements")
                ? "bg-neutral-800 border border-brand-gold/30"
                : "hover:bg-neutral-900"
            }`}
          >
            <ArrowRightLeft
              size={16}
              color={isActive("movements") ? "#EAD32D" : "#9CA3AF"}
            />
            <Text
              className={`text-xs font-bold ml-2 ${
                isActive("movements") ? "text-brand-gold" : "text-neutral-300"
              }`}
            >
              Movimientos
            </Text>
          </TouchableOpacity>

          {/* Existencias */}
          <TouchableOpacity
            onPress={() => router.push("/inventory")}
            className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              isActive("inventory")
                ? "bg-neutral-800 border border-brand-gold/30"
                : "hover:bg-neutral-900"
            }`}
          >
            <Boxes
              size={16}
              color={isActive("inventory") ? "#EAD32D" : "#9CA3AF"}
            />
            <Text
              className={`text-xs font-bold ml-2 ${
                isActive("inventory") ? "text-brand-gold" : "text-neutral-300"
              }`}
            >
              Stock
            </Text>
          </TouchableOpacity>

          {/* Devoluciones */}
          <TouchableOpacity
            onPress={() => router.push("/returns" as any)}
            className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
              isActive("returns")
                ? "bg-neutral-800 border border-brand-gold/30"
                : "hover:bg-neutral-900"
            }`}
          >
            <RotateCcw
              size={16}
              color={isActive("returns") ? "#EAD32D" : "#9CA3AF"}
            />
            <Text
              className={`text-xs font-bold ml-2 ${
                isActive("returns") ? "text-brand-gold" : "text-neutral-300"
              }`}
            >
              Devoluciones
            </Text>
          </TouchableOpacity>

          {/* Reportes (Admin y Supervisor) */}
          {(role === "admin" || role === "supervisor") && (
            <TouchableOpacity
              onPress={() => router.push("/reports")}
              className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                isActive("reports")
                  ? "bg-neutral-800 border border-brand-gold/30"
                  : "hover:bg-neutral-900"
              }`}
            >
              <FileText
                size={16}
                color={isActive("reports") ? "#EAD32D" : "#9CA3AF"}
              />
              <Text
                className={`text-xs font-bold ml-2 ${
                  isActive("reports") ? "text-brand-gold" : "text-neutral-300"
                }`}
              >
                Reportes
              </Text>
            </TouchableOpacity>
          )}

          {/* Usuarios (Admin y Supervisor) */}
          {(role === "admin" || role === "supervisor") && (
            <TouchableOpacity
              onPress={() => router.push("/users")}
              className={`flex-row items-center px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                isActive("users")
                  ? "bg-neutral-800 border border-brand-gold/30"
                  : "hover:bg-neutral-900"
              }`}
            >
              <Users
                size={16}
                color={isActive("users") ? "#EAD32D" : "#9CA3AF"}
              />
              <Text
                className={`text-xs font-bold ml-2 ${
                  isActive("users") ? "text-brand-gold" : "text-neutral-300"
                }`}
              >
                Personal
              </Text>
            </TouchableOpacity>
          )}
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
                {role === "admin"
                  ? "Administrador"
                  : role === "supervisor"
                  ? "Supervisor"
                  : "Bodega"}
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
