import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { AlertTriangle, ArrowLeft } from "lucide-react-native";
import { useProductDetail } from "@/features/products/hooks/useProductDetail";
import { ProductDetailSummaryCard } from "@/features/products/components/ProductDetailSummaryCard";
import { ProductDetailActionsBar } from "@/features/products/components/ProductDetailActionsBar";
import { ProductMovementsHistoryCard } from "@/features/products/components/ProductMovementsHistoryCard";

export default function ProductDetailScreen() {
  const {
    product,
    movements,
    inventoryInfo,
    warehouseStocks,
    isLoading,
    isDeleting,
    isRestoring,
    confirmingDelete,
    errorMessage,
    canEdit,
    canDelete,
    requestDelete,
    cancelDelete,
    executeDelete,
    handleRestore,
  } = useProductDetail();

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#DC2626" />
        <Text className="text-brand-gray text-xs mt-3">
          Cargando producto...
        </Text>
      </View>
    );
  }

  if (!product) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <AlertTriangle size={36} color="#DC2626" />
        <Text className="text-brand-black font-bold text-base mt-2">
          Producto no encontrado
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-4 bg-brand-black px-4 py-2.5 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">
            Volver al catálogo
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-5xl mx-auto p-4 md:p-8">
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center mb-4 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">
            Volver al Catálogo
          </Text>
        </TouchableOpacity>

        {errorMessage && (
          <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
            <AlertTriangle size={18} color="#DC2626" />
            <Text className="text-red-700 text-xs ml-2 flex-1">
              {errorMessage}
            </Text>
          </View>
        )}

        <ProductDetailSummaryCard
          product={product}
          inventoryInfo={inventoryInfo}
          warehouseStocks={warehouseStocks}
        />

        <ProductDetailActionsBar
          product={product}
          canEdit={canEdit}
          canDelete={canDelete}
          isDeleting={isDeleting}
          isRestoring={isRestoring}
          confirmingDelete={confirmingDelete}
          onRequestDelete={requestDelete}
          onCancelDelete={cancelDelete}
          onConfirmDelete={executeDelete}
          onRestore={handleRestore}
        />

        <ProductMovementsHistoryCard movements={movements} />
      </View>
    </ScrollView>
  );
}
