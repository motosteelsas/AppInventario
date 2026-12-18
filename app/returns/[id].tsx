import React from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { AlertCircle, ArrowLeft } from "lucide-react-native";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useReturnDetail } from "@/features/returns/hooks/useReturnDetail";
import { ReturnDetailSummaryCard } from "@/features/returns/components/ReturnDetailSummaryCard";
import {
  ReturnDetailActionsCard,
  ReturnDetailItemsCard,
} from "@/features/returns/components/ReturnDetailSections";

export default function ReturnDetailScreen() {
  const {
    returnRecord,
    isLoading,
    isUpdating,
    errorMessage,
    actionError,
    pendingStatus,
    setPendingStatus,
    canManage,
    confirmStatusUpdate,
  } = useReturnDetail();

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#A16207" />
        <Text className="text-brand-gray text-xs mt-3">
          Cargando detalle de devolución...
        </Text>
      </View>
    );
  }

  if (errorMessage || !returnRecord) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <AlertCircle size={40} color="#DC2626" />
        <Text className="text-brand-black font-bold text-base mt-3 text-center">
          {errorMessage || "Devolución no encontrada"}
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-4 bg-brand-black px-5 py-2.5 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const confirmMessage =
    pendingStatus === "restocked"
      ? `¿Confirma reingresar los artículos de #DEV-${returnRecord.return_number} al inventario vendible de MotoSteel?`
      : pendingStatus === "delivered_to_owner"
        ? `¿Confirma que la devolución #DEV-${returnRecord.return_number} fue entregada a Jhon?`
        : `¿Confirma marcar la devolución #DEV-${returnRecord.return_number} como Dañada / Pérdida?`;

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-4xl mx-auto p-4 md:p-8">
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center mb-4 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">
            Volver a Devoluciones
          </Text>
        </TouchableOpacity>

        <ReturnDetailSummaryCard returnRecord={returnRecord} />

        <ReturnDetailItemsCard items={returnRecord.items} />

        {canManage && !returnRecord.restocked ? (
          <ReturnDetailActionsCard
            returnRecord={returnRecord}
            isUpdating={isUpdating}
            actionError={actionError}
            onSelectStatus={setPendingStatus}
          />
        ) : null}
      </View>

      <ConfirmModal
        visible={pendingStatus !== null}
        title="Confirmar Cambio de Estado"
        message={confirmMessage}
        confirmLabel="Confirmar"
        destructive={pendingStatus === "damaged"}
        isLoading={isUpdating}
        onConfirm={confirmStatusUpdate}
        onCancel={() => setPendingStatus(null)}
      />
    </ScrollView>
  );
}
