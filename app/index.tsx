import React from "react";
import { View, Text, Pressable } from "react-native";
import { ShieldCheck, Package, ArrowRightLeft, UserCheck } from "lucide-react-native";

export default function HomeScreen() {
  return (
    <View className="flex-1 bg-brand-surface p-6 justify-between">
      <View className="mt-4">
        {/* Header Badge */}
        <View className="flex-row items-center space-x-2 bg-brand-black px-4 py-2 rounded-lg self-start mb-6">
          <ShieldCheck size={20} color="#DC2626" />
          <Text className="text-white font-bold text-sm tracking-wider uppercase ml-2">
            Moto Steel — Sistema Interno
          </Text>
        </View>

        {/* Title */}
        <Text className="text-3xl font-extrabold text-brand-black mb-2">
          Control de Inventario
        </Text>
        <Text className="text-brand-gray text-base leading-relaxed mb-8">
          Sistema centralizado de existencias, movimientos transaccionales y auditoría interna para Moto Steel.
        </Text>

        {/* Capability Cards (Visual Check) */}
        <View className="space-y-3 gap-3">
          <View className="flex-row items-center p-4 bg-white rounded-xl border border-brand-border shadow-sm">
            <View className="w-10 h-10 rounded-lg bg-red-100 items-center justify-center mr-3">
              <Package size={22} color="#DC2626" />
            </View>
            <View className="flex-1">
              <Text className="text-brand-black font-semibold text-base">Gestión de Productos</Text>
              <Text className="text-brand-gray text-xs">Catálogo técnico y control de existencias</Text>
            </View>
          </View>

          <View className="flex-row items-center p-4 bg-white rounded-xl border border-brand-border shadow-sm">
            <View className="w-10 h-10 rounded-lg bg-gray-100 items-center justify-center mr-3">
              <ArrowRightLeft size={22} color="#121212" />
            </View>
            <View className="flex-1">
              <Text className="text-brand-black font-semibold text-base">Movimientos Seguros</Text>
              <Text className="text-brand-gray text-xs">Entradas, salidas y ajustes transaccionales</Text>
            </View>
          </View>

          <View className="flex-row items-center p-4 bg-white rounded-xl border border-brand-border shadow-sm">
            <View className="w-10 h-10 rounded-lg bg-gray-100 items-center justify-center mr-3">
              <UserCheck size={22} color="#121212" />
            </View>
            <View className="flex-1">
              <Text className="text-brand-black font-semibold text-base">Control de Acceso</Text>
              <Text className="text-brand-gray text-xs">Administrador, Supervisor y Bodega</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Footer Info */}
      <View className="pt-6 border-t border-brand-border items-center">
        <Text className="text-brand-gray text-xs">
          Fase 1: Preparación técnica completada exitosamente
        </Text>
        <Text className="text-brand-black font-medium text-xs mt-1">
          Expo SDK 58 • React Native 0.88.1 • NativeWind v4
        </Text>
      </View>
    </View>
  );
}
