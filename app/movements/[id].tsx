import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Pressable,
  TextInput,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { useFeedback } from "@/context/FeedbackContext";
import { inventoryService, FullMovementDetail } from "@/features/inventory/services/inventoryService";
import { MovementType } from "@/types/database";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Calendar,
  User,
  ShieldCheck,
  AlertCircle,
  FileCheck2,
  Ban,
  AlertTriangle,
  ExternalLink,
} from "lucide-react-native";
import { formatColombiaDate } from "@/utils/dateFormat";

export default function MovementDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const { showToast } = useFeedback();
  const [movement, setMovement] = useState<FullMovementDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const data = await inventoryService.getMovementDetail(id);
      setMovement(data);
    } catch (err: any) {
      setErrorMessage(err?.message || "Error al cargar el detalle del movimiento.");
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleConfirmCancel = async () => {
    if (!movement) return;
    const trimmed = cancelReason.trim();
    if (trimmed.length < 3) {
      setCancelError("Indique un motivo obligatorio de al menos 3 caracteres.");
      return;
    }

    setCancelError(null);
    setIsCancelling(true);
    try {
      const res = await inventoryService.cancelInventoryMovement(movement.id, trimmed);
      setCancelModalVisible(false);
      setCancelReason("");
      showToast(
        `Movimiento #${movement.movement_number} anulado (contramovimiento #${res.reversal_movement_number}).`,
        "success"
      );
      await loadDetail();
    } catch (err: any) {
      setCancelError(err?.message || "No fue posible anular el movimiento.");
    } finally {
      setIsCancelling(false);
    }
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const renderBadge = (type: MovementType) => {
    switch (type) {
      case "receipt":
        return (
          <View className="flex-row items-center bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
            <ArrowDownLeft size={14} color="#059669" />
            <Text className="text-emerald-700 font-bold text-xs uppercase ml-1">
              Entrada
            </Text>
          </View>
        );
      case "issue":
        return (
          <View className="flex-row items-center bg-red-50 border border-red-200 px-3 py-1 rounded-lg">
            <ArrowUpRight size={14} color="#DC2626" />
            <Text className="text-red-700 font-bold text-xs uppercase ml-1">
              Salida
            </Text>
          </View>
        );
      case "adjustment_in":
        return (
          <View className="flex-row items-center bg-blue-50 border border-blue-200 px-3 py-1 rounded-lg">
            <ArrowLeftRight size={14} color="#2563EB" />
            <Text className="text-blue-700 font-bold text-xs uppercase ml-1">
              Ajuste Positivo (+)
            </Text>
          </View>
        );
      case "adjustment_out":
        return (
          <View className="flex-row items-center bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
            <ArrowLeftRight size={14} color="#D97706" />
            <Text className="text-amber-700 font-bold text-xs uppercase ml-1">
              Ajuste Negativo (-)
            </Text>
          </View>
        );
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#DC2626" />
        <Text className="text-brand-gray text-xs mt-3">Cargando movimiento...</Text>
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

  const grandTotal = movement.items.reduce((sum, it) => sum + it.total_cost, 0);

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
          <Text className="text-red-700 text-xs ml-2 flex-1">{errorMessage}</Text>
        </View>
      )}

      {/* Encabezado Inmutable */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
        <View className="flex-row items-center justify-between mb-3 flex-wrap gap-2">
          <View className="flex-row items-center gap-2">
            <Text className="text-2xl font-black text-brand-black">
              Movimiento #{movement.movement_number}
            </Text>
            {movement.status === "cancelled" && (
              <View className="bg-red-100 border border-red-300 px-2.5 py-1 rounded-lg">
                <Text className="text-red-800 font-black text-[11px] uppercase">
                  Anulado
                </Text>
              </View>
            )}
          </View>
          {renderBadge(movement.movement_type)}
        </View>

        {movement.status === "cancelled" ? (
          <View className="bg-red-50 border border-red-200 p-3.5 rounded-xl mb-3">
            <View className="flex-row items-center mb-1">
              <Ban size={15} color="#DC2626" />
              <Text className="text-red-800 text-xs font-black ml-1.5 uppercase">
                Movimiento Anulado
              </Text>
            </View>
            {movement.cancellation_reason ? (
              <Text className="text-red-700 text-xs mt-1">
                Motivo: <Text className="font-semibold">{movement.cancellation_reason}</Text>
              </Text>
            ) : null}
            {movement.cancelled_by_name || movement.cancelled_at ? (
              <Text className="text-red-700 text-[11px] mt-1">
                {movement.cancelled_by_name ? `Por: ${movement.cancelled_by_name}` : ""}
                {movement.cancelled_at
                  ? ` • ${formatColombiaDate(movement.cancelled_at, { withSeconds: true })}`
                  : ""}
              </Text>
            ) : null}
            {movement.related_movement_id ? (
              <TouchableOpacity
                onPress={() => router.push(`/movements/${movement.related_movement_id}`)}
                className="flex-row items-center mt-2 self-start bg-white border border-red-200 px-3 py-1.5 rounded-lg"
              >
                <ExternalLink size={12} color="#B91C1C" />
                <Text className="text-red-700 font-bold text-xs ml-1.5">
                  Ver Contramovimiento
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View className="flex-row items-center justify-between bg-gray-50 p-2.5 rounded-xl mb-3 border border-gray-100 flex-wrap gap-2">
            <View className="flex-row items-center">
              <ShieldCheck size={16} color="#16A34A" />
              <Text className="text-gray-700 text-xs ml-2 font-medium">
                Registro inmutable confirmado por el motor PostgreSQL.
              </Text>
            </View>
            {movement.related_movement_id ? (
              <TouchableOpacity
                onPress={() => router.push(`/movements/${movement.related_movement_id}`)}
                className="flex-row items-center bg-white border border-gray-200 px-2.5 py-1 rounded-lg"
              >
                <ExternalLink size={12} color="#121212" />
                <Text className="text-brand-black font-bold text-[11px] ml-1">
                  Ver movimiento vinculado
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        <View className="gap-2 pt-2 border-t border-gray-100">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Calendar size={14} color="#6B7280" />
              <Text className="text-brand-gray text-xs ml-1.5">Fecha y Hora:</Text>
            </View>
            <Text className="text-brand-black font-semibold text-xs">
              {formatColombiaDate(movement.created_at, { withSeconds: true })}
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <User size={14} color="#6B7280" />
              <Text className="text-brand-gray text-xs ml-1.5">Responsable:</Text>
            </View>
            <Text className="text-brand-black font-semibold text-xs">
              {movement.user_name}
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="text-brand-gray text-xs">Bodega:</Text>
            <Text className="text-brand-black font-semibold text-xs">
              {movement.warehouse_name}
            </Text>
          </View>

          {movement.reference ? (
            <View className="flex-row items-center justify-between">
              <Text className="text-brand-gray text-xs">Referencia:</Text>
              <Text className="text-brand-black font-semibold text-xs">
                {movement.reference}
              </Text>
            </View>
          ) : null}

          {movement.notes ? (
            <View className="mt-1 pt-2 border-t border-gray-100">
              <Text className="text-brand-gray text-[11px] font-bold uppercase mb-0.5">
                Observaciones / Justificación:
              </Text>
              <Text className="text-brand-black text-xs italic">
                {movement.notes}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Artículos Incluidos */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-6">
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-base font-black text-brand-black">
            Productos ({movement.items.length})
          </Text>
          <Text className="text-xs font-bold text-brand-black">
            Total: {formatCurrency(grandTotal)}
          </Text>
        </View>

        {movement.items.map((item, index) => (
          <View
            key={item.id}
            className="py-3 border-b border-gray-100 last:border-b-0"
          >
            <View className="flex-row items-center justify-between">
              <Text className="text-brand-black font-bold text-sm flex-1 mr-2">
                {index + 1}. {item.product_name}
              </Text>
              <Text className="text-brand-black font-black text-sm">
                {formatCurrency(item.total_cost)}
              </Text>
            </View>
            <View className="flex-row items-center justify-between mt-1">
              <Text className="text-brand-gray text-xs">
                Cantidad: <Text className="font-semibold text-brand-black">{Math.round(Number(item.quantity)).toLocaleString("es-CO")}</Text>
              </Text>
              <Text className="text-brand-gray text-xs">
                Costo Unitario: <Text className="font-semibold text-brand-black">{formatCurrency(item.unit_cost)}</Text>
              </Text>
            </View>
          </View>
        ))}
      </View>

      {role === "admin" && movement.status !== "cancelled" && (
        <TouchableOpacity
          onPress={() => {
            setCancelReason("");
            setCancelError(null);
            setCancelModalVisible(true);
          }}
          className="bg-red-600 py-3.5 rounded-xl flex-row items-center justify-center mb-8 shadow-sm"
        >
          <Ban size={16} color="#FFFFFF" />
          <Text className="text-white font-bold text-xs uppercase ml-2">
            Anular Movimiento
          </Text>
        </TouchableOpacity>
      )}
      </View>

      {/* Modal de Confirmación de Anulación (Solo Admin) */}
      <Modal
        visible={cancelModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isCancelling) setCancelModalVisible(false);
        }}
      >
        <Pressable
          onPress={() => !isCancelling && setCancelModalVisible(false)}
          className="flex-1 bg-black/50 justify-center items-center p-5"
        >
          <Pressable
            onPress={() => {}}
            className="w-full max-w-md bg-white rounded-2xl border border-brand-border p-5 shadow-xl"
          >
            <View className="flex-row items-center mb-3">
              <View className="w-10 h-10 rounded-xl bg-red-50 items-center justify-center mr-3">
                <AlertTriangle size={20} color="#DC2626" />
              </View>
              <Text className="text-base font-black text-brand-black flex-1">
                Anular Movimiento #{movement.movement_number}
              </Text>
            </View>

            <Text className="text-xs text-brand-gray leading-relaxed mb-3">
              Esta acción creará un contramovimiento automático para revertir las existencias
              y el costo promedio en {movement.warehouse_name}, conservando la trazabilidad histórica.
            </Text>

            <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
              Motivo de anulación *
            </Text>
            <TextInput
              value={cancelReason}
              onChangeText={setCancelReason}
              placeholder="Ej: Cantidad errónea en factura o traslado duplicado"
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={2}
              className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs mb-3"
            />

            {cancelError ? (
              <View className="bg-red-50 border border-red-200 p-2.5 rounded-xl mb-3">
                <Text className="text-red-700 text-xs font-medium">{cancelError}</Text>
              </View>
            ) : null}

            <View className="flex-row gap-2.5 mt-1">
              <TouchableOpacity
                onPress={() => setCancelModalVisible(false)}
                disabled={isCancelling}
                className="flex-1 py-3 rounded-xl border border-brand-border bg-gray-50 items-center justify-center"
              >
                <Text className="text-xs font-bold text-brand-black">Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleConfirmCancel}
                disabled={isCancelling}
                className="flex-1 py-3 rounded-xl bg-red-600 items-center justify-center"
              >
                {isCancelling ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-xs font-bold text-white">Confirmar Anulación</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}
