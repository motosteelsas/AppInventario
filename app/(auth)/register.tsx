import React from "react";
import { View, Text, TouchableOpacity, Image } from "react-native";
import { router } from "expo-router";
import { ArrowLeft, ShieldAlert } from "lucide-react-native";

/**
 * Pantalla de bloqueo para el antiguo registro público.
 * En Moto Steel Inventory las cuentas internas son creadas únicamente por el Administrador.
 */
export default function RegisterScreen() {
  return (
    <View className="flex-1 bg-brand-surface justify-center items-center p-6">
      <View className="w-full max-w-md bg-white p-6 rounded-2xl border border-brand-border shadow-sm items-center">
        <View className="w-16 h-16 rounded-2xl bg-brand-black items-center justify-center mb-4 border border-brand-gold/30 overflow-hidden">
          <Image
            source={require("../../assets/icon.png")}
            style={{ width: 44, height: 44 }}
            resizeMode="contain"
          />
        </View>

        <View className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 items-center justify-center mb-3">
          <ShieldAlert size={24} color="#DC2626" />
        </View>

        <Text className="text-xl font-black text-brand-black text-center mb-1.5">
          Registro Público Deshabilitado
        </Text>
        <Text className="text-brand-gray text-xs text-center leading-relaxed mb-6">
          Moto Steel Inventory es un sistema interno. Solicita la creación de tu
          cuenta y rol asignado directamente al Administrador.
        </Text>

        <TouchableOpacity
          onPress={() => router.replace("/(auth)/login")}
          className="w-full bg-brand-gold py-3.5 rounded-xl flex-row items-center justify-center shadow-sm active:bg-yellow-500"
        >
          <ArrowLeft size={16} color="#111111" />
          <Text className="text-brand-black font-black text-sm ml-2">
            Volver al Inicio de Sesión
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
