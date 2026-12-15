import "../src/theme/global.css";
import React, { useEffect } from "react";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "@/features/auth/context/AuthContext";
import { View, ActivityIndicator, Text, Image } from "react-native";
import { OfflineBanner } from "@/components/OfflineBanner";
import { WebHeader } from "@/components/WebHeader";
import { MobileNavBar } from "@/components/MobileNavBar";
import { FeedbackProvider } from "@/context/FeedbackContext";

function NavigationGate({ children }: { children: React.ReactNode }) {
  const { session, profile, role, isLoading, isPasswordRecovery } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthGroup = segments[0] === "(auth)";
    const isResetPasswordRoute =
      segments[0] === "reset-password" || segments[1] === "reset-password";

    if (isPasswordRecovery) {
      if (!isResetPasswordRoute) {
        router.replace("/(auth)/reset-password");
      }
      return;
    }

    if (!session || !profile || !profile.is_active) {
      if (!inAuthGroup) {
        router.replace("/(auth)/login");
      }
    } else {
      if ((inAuthGroup && !isResetPasswordRoute) || segments[0] === undefined) {
        if (role === "admin") {
          router.replace("/(admin)");
        } else if (role === "supervisor") {
          router.replace("/(supervisor)");
        } else if (role === "warehouse") {
          router.replace("/(warehouse)");
        }
      } else {
        const currentGroup = segments[0];
        if (currentGroup === "(admin)" && role !== "admin") {
          router.replace(role === "supervisor" ? "/(supervisor)" : "/(warehouse)");
        } else if (currentGroup === "(supervisor)" && role !== "supervisor" && role !== "admin") {
          router.replace("/(warehouse)");
        }
      }
    }
  }, [session, profile, role, isLoading, isPasswordRecovery, segments]);

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center">
        <View className="w-16 h-16 rounded-2xl bg-brand-black items-center justify-center mb-4 shadow-md border border-brand-gold/30 overflow-hidden">
          <Image
            source={require("../assets/icon.png")}
            style={{ width: 44, height: 44 }}
            resizeMode="contain"
          />
        </View>
        <ActivityIndicator size="large" color="#EAD32D" />
        <Text className="text-brand-gray text-xs mt-3 font-medium">
          Cargando credenciales y perfil...
        </Text>
      </View>
    );
  }

  return (
    <>
      <OfflineBanner />
      {children}
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <FeedbackProvider>
          <StatusBar style="light" />
          <View className="flex-1 w-full bg-brand-surface">
            <WebHeader />
            <NavigationGate>
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: "#F9FAFB" },
                }}
              >
                <Stack.Screen name="(auth)" options={{ headerShown: false }} />
                <Stack.Screen name="(admin)" options={{ headerShown: false }} />
                <Stack.Screen name="(supervisor)" options={{ headerShown: false }} />
                <Stack.Screen name="(warehouse)" options={{ headerShown: false }} />
                <Stack.Screen name="index" options={{ headerShown: false }} />
                <Stack.Screen name="products" options={{ headerShown: false }} />
                <Stack.Screen name="inventory" options={{ headerShown: false }} />
                <Stack.Screen name="movements" options={{ headerShown: false }} />
                <Stack.Screen name="returns" options={{ headerShown: false }} />
                <Stack.Screen name="reports" options={{ headerShown: false }} />
                <Stack.Screen name="users" options={{ headerShown: false }} />
              </Stack>
            </NavigationGate>
            <MobileNavBar />
          </View>
        </FeedbackProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
