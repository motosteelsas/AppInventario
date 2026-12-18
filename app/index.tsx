import React from "react";
import { ActivityIndicator, Text, View } from "react-native";

/**
 * Ruta raíz transitoria: NavigationGate en app/_layout.tsx redirige
 * automáticamente según sesión y rol hacia login, dashboard o catálogo.
 */
export default function IndexRedirectScreen() {
  return (
    <View className="flex-1 bg-brand-surface items-center justify-center p-6">
      <ActivityIndicator size="large" color="#EAD32D" />
      <Text className="text-brand-gray text-xs mt-3 font-medium">
        Redirigiendo...
      </Text>
    </View>
  );
}
