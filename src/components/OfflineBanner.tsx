import React from "react";
import { View, Text } from "react-native";
import { WifiOff } from "lucide-react-native";
import { useNetworkStatus } from "@/hooks/useNetworkStatus";

export function OfflineBanner() {
  const { isOffline } = useNetworkStatus();

  if (!isOffline) return null;

  return (
    <View className="bg-brand-red px-4 py-2 flex-row items-center justify-center">
      <WifiOff size={16} color="#FFFFFF" />
      <Text className="text-white text-xs font-bold ml-2">
        Sin conexión a internet • Operaciones de inventario deshabilitadas
      </Text>
    </View>
  );
}
