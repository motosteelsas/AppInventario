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

interface NewWarehouseModalProps {
  visible: boolean;
  name: string;
  description: string;
  isCreating: boolean;
  onChangeName: (value: string) => void;
  onChangeDescription: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

/**
 * Modal de creación rápida de una sede o bodega adicional para traslados.
 */
export function NewWarehouseModal({
  visible,
  name,
  description,
  isCreating,
  onChangeName,
  onChangeDescription,
  onClose,
  onSubmit,
}: NewWarehouseModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!isCreating) onClose();
      }}
    >
      <Pressable
        onPress={() => !isCreating && onClose()}
        className="flex-1 bg-black/50 justify-center items-center p-5"
      >
        <Pressable
          onPress={() => {}}
          className="w-full max-w-md bg-white rounded-2xl border border-brand-border p-5 shadow-xl"
        >
          <Text className="text-base font-black text-brand-black mb-1">
            Nueva Bodega
          </Text>
          <Text className="text-xs text-brand-gray mb-4">
            Registre una nueva sede o bodega para gestionar traslados e inventarios separados.
          </Text>

          <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1">
            Nombre *
          </Text>
          <TextInput
            value={name}
            onChangeText={onChangeName}
            placeholder="Ej: Bodega Norte / Punto de Venta"
            placeholderTextColor="#9CA3AF"
            className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs mb-3"
          />

          <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1">
            Descripción (Opcional)
          </Text>
          <TextInput
            value={description}
            onChangeText={onChangeDescription}
            placeholder="Dirección o referencia interna"
            placeholderTextColor="#9CA3AF"
            className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs mb-4"
          />

          <View className="flex-row gap-2.5">
            <TouchableOpacity
              onPress={onClose}
              disabled={isCreating}
              className="flex-1 py-3 rounded-xl border border-brand-border bg-gray-50 items-center justify-center"
            >
              <Text className="text-xs font-bold text-brand-black">Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onSubmit}
              disabled={isCreating}
              className="flex-1 py-3 rounded-xl bg-brand-black items-center justify-center"
            >
              {isCreating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text className="text-xs font-bold text-white">Crear Bodega</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
