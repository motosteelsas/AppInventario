import React from "react";
import { View, Text, TouchableOpacity, ScrollView, Image } from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { Boxes, LogOut, PackagePlus, ArrowDownLeft, ArrowUpRight, ArrowLeftRight, ChevronRight, Package, RotateCcw } from "lucide-react-native";
import { router } from "expo-router";

export default function WarehouseDashboardScreen() {
  const { profile, signOut } = useAuth();

  return (
    <ScrollView className="flex-1 bg-brand-surface" contentContainerStyle={{ flexGrow: 1 }}>
      <View className="w-full max-w-7xl mx-auto p-4 md:p-8">
        {/* Acciones Rápidas en Grid Web */}
        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-4">
          Operaciones de Inventario
        </Text>

        <View className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {/* 1. Registrar Entrada */}
          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=receipt")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-emerald-600 hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-emerald-100 items-center justify-center mb-4">
                <ArrowDownLeft size={24} color="#059669" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Registrar Entrada</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Recepción de mercancía con cálculo automático del costo promedio ponderado.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-emerald-700 mr-1">Nueva entrada</Text>
              <ChevronRight size={16} color="#059669" />
            </View>
          </TouchableOpacity>

          {/* 2. Registrar Salida */}
          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=issue")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-red-600 hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-red-100 items-center justify-center mb-4">
                <ArrowUpRight size={24} color="#A16207" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Registrar Salida</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Despacho o consumo de productos descontando del stock físico disponible.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-yellow-700 mr-1">Nueva salida</Text>
              <ChevronRight size={16} color="#A16207" />
            </View>
          </TouchableOpacity>

          {/* 3. Registrar Ajuste */}
          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=adjustment_in")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-amber-600 hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-amber-100 items-center justify-center mb-4">
                <ArrowLeftRight size={24} color="#D97706" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Ajuste de Stock</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Corrección por conteo físico o merma con justificación obligatoria.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-amber-700 mr-1">Nuevo ajuste</Text>
              <ChevronRight size={16} color="#D97706" />
            </View>
          </TouchableOpacity>

          {/* 4. Productos y Existencias */}
          <TouchableOpacity
            onPress={() => router.push("/products")}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-gray-100 items-center justify-center mb-4">
                <Package size={24} color="#121212" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Catálogo y Stock</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Crear nuevos productos en catálogo o verificar existencias en bodega.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-brand-black mr-1">Ver productos</Text>
              <ChevronRight size={16} color="#121212" />
            </View>
          </TouchableOpacity>

          {/* 5. Devoluciones */}
          <TouchableOpacity
            onPress={() => router.push("/returns" as any)}
            className="flex-col justify-between p-6 bg-white rounded-2xl border border-brand-border shadow-sm hover:border-brand-black hover:shadow-md transition-all cursor-pointer md:col-span-2 lg:col-span-4"
          >
            <View>
              <View className="w-12 h-12 rounded-xl bg-amber-50 items-center justify-center mb-4">
                <RotateCcw size={24} color="#A16207" />
              </View>
              <Text className="text-brand-black font-bold text-lg mb-1">Devoluciones</Text>
              <Text className="text-brand-gray text-xs leading-relaxed">
                Registrar devoluciones por plataforma y propietario (MotoSteel o Jhon) con control de estado.
              </Text>
            </View>
            <View className="flex-row items-center mt-5">
              <Text className="text-xs font-bold text-yellow-700 mr-1">Gestionar devoluciones</Text>
              <ChevronRight size={16} color="#A16207" />
            </View>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}
