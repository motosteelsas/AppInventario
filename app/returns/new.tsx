import React from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ShieldAlert,
} from "lucide-react-native";
import { useNewReturnForm } from "@/features/returns/hooks/useNewReturnForm";
import { ReturnFormHeaderCard } from "@/features/returns/components/ReturnFormHeaderCard";
import { ReturnItemsSection } from "@/features/returns/components/ReturnItemsSection";

export default function NewReturnScreen() {
  const form = useNewReturnForm();

  if (!form.canRegister) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ShieldAlert size={48} color="#DC2626" />
        <Text className="text-brand-black font-black text-xl mt-3 text-center">
          Acceso Restringido
        </Text>
        <Text className="text-brand-gray text-xs text-center mt-1 mb-6">
          Su rol no tiene autorización para registrar devoluciones.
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

  if (form.isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#A16207" />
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

        <ReturnFormHeaderCard
          warehouseName={form.warehouseName}
          owner={form.owner}
          onSelectOwner={form.handleSelectOwner}
          platform={form.platform}
          onSelectPlatform={form.setPlatform}
          condition={form.condition}
          onSelectCondition={form.handleSelectCondition}
          restockToInventory={form.restockToInventory}
          onChangeRestock={form.setRestockToInventory}
          reason={form.reason}
          onChangeReason={form.setReason}
          notes={form.notes}
          onChangeNotes={form.setNotes}
        />

        {form.errorMessage ? (
          <View className="flex-row items-center bg-red-50 border border-red-200 p-3.5 rounded-xl mb-4">
            <AlertTriangle size={18} color="#DC2626" />
            <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">
              {form.errorMessage}
            </Text>
          </View>
        ) : null}

        <ReturnItemsSection
          catalog={form.catalog}
          selectedItems={form.selectedItems}
          activePicker={form.activePicker}
          isSearchingCatalog={form.isSearchingCatalog}
          onCatalogSearchChange={form.handleCatalogSearchChange}
          onTogglePicker={form.togglePicker}
          onAddItem={form.handleAddItem}
          onUpdateQty={form.handleUpdateQty}
          onRemoveItem={form.handleRemoveItem}
        />

        <TouchableOpacity
          onPress={form.handleSubmit}
          disabled={form.isSubmitting}
          className="bg-brand-gold py-4 rounded-2xl flex-row items-center justify-center shadow-md mb-8 active:bg-yellow-500"
        >
          {form.isSubmitting ? (
            <ActivityIndicator color="#111111" size="small" />
          ) : (
            <>
              <CheckCircle2 size={18} color="#111111" />
              <Text className="text-brand-black font-black text-sm ml-2">
                Guardar Devolución
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
