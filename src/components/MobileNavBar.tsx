import React, { useState } from "react";
import { Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import { router, useSegments } from "expo-router";
import { LayoutDashboard, MoreHorizontal, X } from "lucide-react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  APP_NAV_ITEMS,
  canSeeAdminNavigation,
  getDashboardRouteForRole,
  isNavSegmentActive,
} from "@/constants/navigation";

const MOBILE_PRIMARY_ORDER = ["products", "inventory", "movements", "returns"];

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
  const canSeeAdminMenu = canSeeAdminNavigation(role);
  const dashboardRoute = getDashboardRouteForRole(role);
  const dashboardActive = isNavSegmentActive(currentSegment, "dashboard");

  const primaryTabs = MOBILE_PRIMARY_ORDER.map((seg) =>
    APP_NAV_ITEMS.find((it) => it.segment === seg)
  ).filter((item): item is (typeof APP_NAV_ITEMS)[number] => Boolean(item));

  const adminModalItems = APP_NAV_ITEMS.filter((item) => item.adminOnly);
  const moreActive =
    isNavSegmentActive(currentSegment, "reports") ||
    isNavSegmentActive(currentSegment, "users");

  return (
    <>
      <View
        testID="mobile-nav-bar"
        className="flex md:hidden flex-row items-center justify-around bg-brand-black border-t border-neutral-800 px-1 py-2"
      >
        {canSeeAdminMenu ? (
          <TouchableOpacity
            onPress={() => router.replace(dashboardRoute as any)}
            className="items-center px-2 py-1"
          >
            <LayoutDashboard
              size={18}
              color={dashboardActive ? "#EAD32D" : "#9CA3AF"}
            />
            <Text
              className={`text-[10px] font-bold mt-0.5 ${
                dashboardActive ? "text-brand-gold" : "text-neutral-300"
              }`}
            >
              Inicio
            </Text>
          </TouchableOpacity>
        ) : null}

        {primaryTabs.map(({ segment, route, mobileLabel, Icon }) => {
          const active = isNavSegmentActive(currentSegment, segment);
          return (
            <TouchableOpacity
              key={segment}
              onPress={() => router.push(route as any)}
              className="items-center px-2 py-1"
            >
              <Icon size={18} color={active ? "#EAD32D" : "#9CA3AF"} />
              <Text
                className={`text-[10px] font-bold mt-0.5 ${
                  active ? "text-brand-gold" : "text-neutral-300"
                }`}
              >
                {mobileLabel}
              </Text>
            </TouchableOpacity>
          );
        })}

        {canSeeAdminMenu ? (
          <TouchableOpacity
            testID="mobile-nav-more"
            onPress={() => setMoreOpen(true)}
            className="items-center px-2 py-1"
          >
            <MoreHorizontal
              size={18}
              color={moreActive ? "#EAD32D" : "#9CA3AF"}
            />
            <Text
              className={`text-[10px] font-bold mt-0.5 ${
                moreActive ? "text-brand-gold" : "text-neutral-300"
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
                {adminModalItems.map(
                  ({ segment, route, mobileModalLabel, webLabel, Icon }) => (
                    <TouchableOpacity
                      key={segment}
                      onPress={() => {
                        setMoreOpen(false);
                        router.push(route as any);
                      }}
                      className="flex-row items-center p-3.5 rounded-2xl bg-gray-50 border border-brand-border"
                    >
                      <Icon
                        size={18}
                        color={segment === "reports" ? "#A16207" : "#121212"}
                      />
                      <Text className="text-sm font-bold text-brand-black ml-3">
                        {mobileModalLabel || webLabel}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </>
  );
}
