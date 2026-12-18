import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { AlertCircle, ArrowLeft, Ban } from "lucide-react-native";
import { useMovementDetail } from "@/features/inventory/hooks/useMovementDetail";
import { MovementHeaderCard } from "@/features/inventory/components/MovementHeaderCard";
import { MovementItemsCard } from "@/features/inventory/components/MovementItemsCard";
import { CancelMovementModal } from "@/features/inventory/components/CancelMovementModal";

export default function MovementDetailScreen() {
  const {
    movement,
    isLoading,
    errorMessage,
    canCancel,
    grandTotal,
    cancelModalVisible,
    cancelReason,
    setCancelReason,
    cancelError,
    isCancelling,
    openCancelModal,
    closeCancelModal,
    handleConfirmCancel,
  } = useMovementDetail();

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#DC2626" />
        <Text className="text-brand-gray text-xs mt-3">
          Cargando movimiento...
        </Text>
      </View>
    );
  }

  if (!movement) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <AlertCircle size={36} color="#DC2626" />
        <Text className="text-brand-black font-bold text-base mt-2">
          Movimiento no encontrado
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-4 bg-brand-black px-4 py-2.5 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Regresar</Text>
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
            Volver al Historial
          </Text>
        </TouchableOpacity>

        {errorMessage && (
          <View className="flex-row items-center bg-red-50 border border-red-200 p-3.5 rounded-xl mb-4">
            <AlertCircle size={18} color="#DC2626" />
            <Text className="text-red-700 text-xs ml-2 flex-1">
              {errorMessage}
            </Text>
          </View>
        )}

        <MovementHeaderCard movement={movement} />

        <MovementItemsCard items={movement.items} grandTotal={grandTotal} />

        {canCancel && (
          <TouchableOpacity
            onPress={openCancelModal}
            className="bg-red-600 py-3.5 rounded-xl flex-row items-center justify-center mb-8 shadow-sm"
          >
            <Ban size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs uppercase ml-2">
              Anular Movimiento
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <CancelMovementModal
        visible={cancelModalVisible}
        movementNumber={movement.movement_number}
        warehouseName={movement.warehouse_name}
        cancelReason={cancelReason}
        onChangeCancelReason={setCancelReason}
        cancelError={cancelError}
        isCancelling={isCancelling}
        onClose={closeCancelModal}
        onConfirm={handleConfirmCancel}
      />
    </ScrollView>
  );
}
