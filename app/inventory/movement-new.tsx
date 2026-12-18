import React from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  ExtendedMovementMode,
  useNewMovementForm,
} from "@/features/inventory/hooks/useNewMovementForm";
import { MovementModeSelector } from "@/features/inventory/components/MovementModeSelector";
import { TransferWarehousesCard } from "@/features/inventory/components/TransferWarehousesCard";
import { MovementItemsEditor } from "@/features/inventory/components/MovementItemsEditor";
import { NewWarehouseModal } from "@/features/inventory/components/NewWarehouseModal";
import { hasPermission } from "@/constants/permissions";

export default function NewMovementScreen() {
  const { type } = useLocalSearchParams<{ type?: ExtendedMovementMode }>();
  const { role } = useAuth();

  // Administrador, Supervisor y Personal de bodega pueden registrar movimientos
  const canRegister = hasPermission(role, "inventory:operate");

  const {
    movementTitle,
    movementType,
    setMovementType,
    warehouses,
    warehouseId,
    warehouseName,
    toWarehouseId,
    setToWarehouseId,
    reference,
    setReference,
    notes,
    setNotes,
    selectedItems,
    activePicker,
    setActivePicker,
    isLoading,
    isSubmitting,
    errorMessage,
    warehouseModalOpen,
    setWarehouseModalOpen,
    newWarehouseName,
    setNewWarehouseName,
    newWarehouseDesc,
    setNewWarehouseDesc,
    isCreatingWarehouse,
    warehouseCatalog,
    warehouseOptions,
    isSearchingCatalog,
    handleCatalogSearchChange,
    handleSelectSourceWarehouse,
    handleCreateWarehouse,
    handleAddItem,
    handleRemoveItem,
    handleUpdateItem,
    handleSubmit,
  } = useNewMovementForm(type, canRegister);

  if (!canRegister) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ShieldAlert size={48} color="#DC2626" />
        <Text className="text-brand-black font-black text-xl mt-3 text-center">
          Acceso Restringido
        </Text>
        <Text className="text-brand-gray text-xs text-center mt-1 mb-6">
          Su rol no tiene autorización para registrar movimientos en el inventario.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-brand-black px-6 py-3 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Regresar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#DC2626" />
        <Text className="text-brand-gray text-xs mt-3">Cargando catálogo...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-brand-surface"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        className="w-full max-w-4xl mx-auto p-4 md:p-8"
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center mb-4 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">
            Volver
          </Text>
        </TouchableOpacity>

        {/* Encabezado y configuración de movimiento */}
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <Text className="text-xl font-black text-brand-black mb-1">
            {movementTitle}
          </Text>
          <Text className="text-brand-gray text-xs mb-4">
            Bodega:{" "}
            <Text className="font-semibold text-brand-black">
              {warehouseName}
            </Text>
          </Text>

          <MovementModeSelector
            movementType={movementType}
            onSelect={setMovementType}
          />

          <TransferWarehousesCard
            movementType={movementType}
            warehouses={warehouses}
            warehouseId={warehouseId}
            toWarehouseId={toWarehouseId}
            warehouseOptions={warehouseOptions}
            canCreateWarehouse={canRegister}
            onSelectSource={handleSelectSourceWarehouse}
            onSelectDestination={setToWarehouseId}
            onOpenNewWarehouse={() => setWarehouseModalOpen(true)}
          />

          {/* Referencia y Justificación */}
          <View className="mb-3">
            <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
              Referencia / Documento de Soporte (Opcional)
            </Text>
            <TextInput
              value={reference}
              onChangeText={setReference}
              placeholder="Ej: Factura Proveedor #1042 o Remisión"
              placeholderTextColor="#9CA3AF"
              className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs"
            />
          </View>

          <View>
            <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
              Observaciones / Justificación{" "}
              {movementType.startsWith("adjustment") ? "*" : "(Opcional)"}
            </Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder={
                movementType.startsWith("adjustment")
                  ? "Obligatorio: explique el motivo del ajuste de inventario..."
                  : "Notas o comentarios adicionales..."
              }
              placeholderTextColor="#9CA3AF"
              multiline
              numberOfLines={2}
              className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs"
            />
          </View>
        </View>

        {errorMessage && (
          <View className="flex-row items-center bg-red-50 border border-red-200 p-3.5 rounded-xl mb-4">
            <AlertTriangle size={18} color="#DC2626" />
            <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">
              {errorMessage}
            </Text>
          </View>
        )}

        <MovementItemsEditor
          movementType={movementType}
          selectedItems={selectedItems}
          warehouseCatalog={warehouseCatalog}
          activePicker={activePicker}
          isSearchingCatalog={isSearchingCatalog}
          onCatalogSearchChange={handleCatalogSearchChange}
          onTogglePicker={() => setActivePicker(!activePicker)}
          onAddItem={handleAddItem}
          onRemoveItem={handleRemoveItem}
          onUpdateItem={handleUpdateItem}
        />

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isSubmitting}
          className="bg-brand-black py-4 rounded-xl flex-row items-center justify-center active:bg-neutral-800 mb-8 shadow-sm"
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" size="small" />
          ) : (
            <>
              <CheckCircle2 size={18} color="#FFFFFF" />
              <Text className="text-white font-bold text-sm ml-2">
                {movementType === "transfer"
                  ? "Confirmar y Ejecutar Traslado"
                  : "Confirmar y Registrar Movimiento"}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      <NewWarehouseModal
        visible={warehouseModalOpen}
        name={newWarehouseName}
        description={newWarehouseDesc}
        isCreating={isCreatingWarehouse}
        onChangeName={setNewWarehouseName}
        onChangeDescription={setNewWarehouseDesc}
        onClose={() => setWarehouseModalOpen(false)}
        onSubmit={handleCreateWarehouse}
      />
    </KeyboardAvoidingView>
  );
}
