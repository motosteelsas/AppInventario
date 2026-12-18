import React from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { AlertTriangle } from "lucide-react-native";

interface CancelMovementModalProps {
  visible: boolean;
  movementNumber: number;
  warehouseName: string;
  cancelReason: string;
  onChangeCancelReason: (value: string) => void;
  cancelError: string | null;
  isCancelling: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

/** Confirmation dialog capturing mandatory reason before creating a reversal movement. */
export function CancelMovementModal({
  visible,
  movementNumber,
  warehouseName,
  cancelReason,
  onChangeCancelReason,
  cancelError,
  isCancelling,
  onClose,
  onConfirm,
}: CancelMovementModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable
        onPress={onClose}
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
              Anular Movimiento #{movementNumber}
            </Text>
          </View>

          <Text className="text-xs text-brand-gray leading-relaxed mb-3">
            Esta acción creará un contramovimiento automático para revertir las
            existencias y el costo promedio en {warehouseName}, conservando la
            trazabilidad histórica.
          </Text>

          <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
            Motivo de anulación *
          </Text>
          <TextInput
            value={cancelReason}
            onChangeText={onChangeCancelReason}
            placeholder="Ej: Cantidad errónea en factura o traslado duplicado"
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={2}
            className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs mb-3"
          />

          {cancelError ? (
            <View className="bg-red-50 border border-red-200 p-2.5 rounded-xl mb-3">
              <Text className="text-red-700 text-xs font-medium">
                {cancelError}
              </Text>
            </View>
          ) : null}

          <View className="flex-row gap-2.5 mt-1">
            <TouchableOpacity
              onPress={onClose}
              disabled={isCancelling}
              className="flex-1 py-3 rounded-xl border border-brand-border bg-gray-50 items-center justify-center"
            >
              <Text className="text-xs font-bold text-brand-black">
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onConfirm}
              disabled={isCancelling}
              className="flex-1 py-3 rounded-xl bg-red-600 items-center justify-center"
            >
              {isCancelling ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-xs font-bold text-white">
                  Confirmar Anulación
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
