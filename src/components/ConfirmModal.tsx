import React from "react";
import { ActivityIndicator, Modal, Pressable, Text, TouchableOpacity, View } from "react-native";
import { AlertTriangle, CheckCircle2 } from "lucide-react-native";

interface ConfirmModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/**
 * Diálogo modal de confirmación compatible con Web, iOS y Android
 * (reemplaza Alert.alert con botones múltiples, no soportado en RN Web).
 */
export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = "Confirmar",
  cancelLabel = "Cancelar",
  destructive = false,
  isLoading = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <Pressable
        onPress={isLoading ? undefined : onCancel}
        className="flex-1 bg-black/50 justify-center items-center p-5"
      >
        <Pressable
          onPress={() => {}}
          className="w-full max-w-md bg-white rounded-2xl border border-brand-border p-5 shadow-xl"
        >
          <View className="flex-row items-center mb-3">
            <View
              className={`w-10 h-10 rounded-xl items-center justify-center mr-3 ${
                destructive ? "bg-red-50" : "bg-amber-50"
              }`}
            >
              {destructive ? (
                <AlertTriangle size={20} color="#DC2626" />
              ) : (
                <CheckCircle2 size={20} color="#A16207" />
              )}
            </View>
            <Text className="text-base font-black text-brand-black flex-1">
              {title}
            </Text>
          </View>

          <Text className="text-xs text-brand-gray leading-relaxed mb-5">
            {message}
          </Text>

          <View className="flex-row gap-2.5">
            <TouchableOpacity
              onPress={onCancel}
              disabled={isLoading}
              className="flex-1 py-3 rounded-xl border border-brand-border bg-gray-50 items-center justify-center"
            >
              <Text className="text-xs font-bold text-brand-black">
                {cancelLabel}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onConfirm}
              disabled={isLoading}
              className={`flex-1 py-3 rounded-xl items-center justify-center ${
                destructive ? "bg-red-600" : "bg-brand-black"
              }`}
            >
              {isLoading ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-xs font-bold text-white">
                  {confirmLabel}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
