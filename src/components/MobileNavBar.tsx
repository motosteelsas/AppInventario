import React, { useState } from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import { router, useSegments } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  ArrowRightLeft,
  Boxes,
  FileText,
  LayoutDashboard,
  MoreHorizontal,
  Package,
  RotateCcw,
  Users,
  X,
} from "lucide-react-native";

/**
 * Barra de navegación inferior exclusiva para dispositivos móviles (oculta en md+).
 * Complementa a WebHeader (que oculta enlaces centrales en pantallas pequeñas).
 */
export function MobileNavBar() {
  const { session, profile, role } = useAuth();
  const segments = useSegments();
  const [moreOpen, setMoreOpen] = useState(false);

  if (!session || !profile || !profile.is_active || segments[0] === "(auth)") {
    return null;
  }

  const currentSegment = segments[0] || "";
  const canSeeAdminMenu = role === "admin" || role === "supervisor";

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
    <>
      <View
        testID="mobile-nav-bar"
        className="flex md:hidden flex-row items-center justify-around bg-brand-black border-t border-neutral-800 px-1 py-2"
      >
        <TouchableOpacity
          onPress={() => router.replace(getDashboardRoute() as any)}
          className="items-center px-2 py-1"
        >
          <LayoutDashboard
            size={18}
            color={isActive("dashboard") ? "#EAD32D" : "#9CA3AF"}
          />
          <Text
            className={`text-[10px] font-bold mt-0.5 ${
              isActive("dashboard") ? "text-brand-gold" : "text-neutral-300"
            }`}
          >
            Inicio
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/products")}
          className="items-center px-2 py-1"
        >
          <Package
            size={18}
            color={isActive("products") ? "#EAD32D" : "#9CA3AF"}
          />
          <Text
            className={`text-[10px] font-bold mt-0.5 ${
              isActive("products") ? "text-brand-gold" : "text-neutral-300"
            }`}
          >
            Productos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/inventory")}
          className="items-center px-2 py-1"
        >
          <Boxes
            size={18}
            color={isActive("inventory") ? "#EAD32D" : "#9CA3AF"}
          />
          <Text
            className={`text-[10px] font-bold mt-0.5 ${
              isActive("inventory") ? "text-brand-gold" : "text-neutral-300"
            }`}
          >
            Stock
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/movements")}
          className="items-center px-2 py-1"
        >
          <ArrowRightLeft
            size={18}
            color={isActive("movements") ? "#EAD32D" : "#9CA3AF"}
          />
          <Text
            className={`text-[10px] font-bold mt-0.5 ${
              isActive("movements") ? "text-brand-gold" : "text-neutral-300"
            }`}
          >
            Kardex
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/returns" as any)}
          className="items-center px-2 py-1"
        >
          <RotateCcw
            size={18}
            color={isActive("returns") ? "#EAD32D" : "#9CA3AF"}
          />
          <Text
            className={`text-[10px] font-bold mt-0.5 ${
              isActive("returns") ? "text-brand-gold" : "text-neutral-300"
            }`}
          >
            Devoluc.
          </Text>
        </TouchableOpacity>

        {canSeeAdminMenu ? (
          <TouchableOpacity
            testID="mobile-nav-more"
            onPress={() => setMoreOpen(true)}
            className="items-center px-2 py-1"
          >
            <MoreHorizontal
              size={18}
              color={
                isActive("reports") || isActive("users") ? "#EAD32D" : "#9CA3AF"
              }
            />
            <Text
              className={`text-[10px] font-bold mt-0.5 ${
                isActive("reports") || isActive("users")
                  ? "text-brand-gold"
                  : "text-neutral-300"
              }`}
            >
              Más
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {canSeeAdminMenu ? (
        <Modal
          visible={moreOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setMoreOpen(false)}
        >
          <Pressable
            onPress={() => setMoreOpen(false)}
            className="flex-1 bg-black/50 justify-end"
          >
            <Pressable
              onPress={() => {}}
              className="bg-white rounded-t-3xl p-5 border-t border-brand-border"
            >
              <View className="flex-row items-center justify-between mb-4">
                <Text className="text-sm font-black text-brand-black uppercase tracking-wider">
                  Módulos Administrativos
                </Text>
                <TouchableOpacity
                  onPress={() => setMoreOpen(false)}
                  accessibilityLabel="Cerrar menú"
                  className="p-1.5 rounded-lg bg-gray-100"
                >
                  <X size={16} color="#121212" />
                </TouchableOpacity>
              </View>

              <View className="gap-2.5 pb-4">
                <TouchableOpacity
                  onPress={() => {
                    setMoreOpen(false);
                    router.push("/reports");
                  }}
                  className="flex-row items-center p-3.5 rounded-2xl bg-gray-50 border border-brand-border"
                >
                  <FileText size={18} color="#A16207" />
                  <Text className="text-sm font-bold text-brand-black ml-3">
                    Reportes PDF y Valorización
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setMoreOpen(false);
                    router.push("/users");
                  }}
                  className="flex-row items-center p-3.5 rounded-2xl bg-gray-50 border border-brand-border"
                >
                  <Users size={18} color="#121212" />
                  <Text className="text-sm font-bold text-brand-black ml-3">
                    Personal y Auditoría
                  </Text>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}
