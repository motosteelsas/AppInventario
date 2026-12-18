import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { router } from "expo-router";
import {
  PackagePlus,
  AlertCircle,
  ArrowLeft,
  Boxes,
  Layers,
} from "lucide-react-native";
import { useCreateProductForm } from "@/features/products/hooks/useCreateProductForm";
import { ProductBrandMotoSection } from "@/features/products/components/ProductBrandMotoSection";
import { SimpleProductFields } from "@/features/products/components/SimpleProductFields";
import { VariantsBatchEditor } from "@/features/products/components/VariantsBatchEditor";

export default function NewProductScreen() {
  const form = useCreateProductForm();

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
          className="flex-row items-center mb-6 self-start px-3 py-1.5 rounded-xl bg-white border border-brand-border hover:bg-gray-50 transition-all cursor-pointer"
        >
          <ArrowLeft size={18} color="#111111" />
          <Text className="text-brand-black font-bold text-xs ml-2">
            Volver a Catálogo
          </Text>
        </TouchableOpacity>

        <View className="bg-white p-6 md:p-8 rounded-2xl border border-brand-border shadow-sm">
          {/* Encabezado */}
          <View className="flex-row items-center mb-6 pb-4 border-b border-brand-border">
            <View className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 items-center justify-center mr-4">
              <PackagePlus size={24} color="#A16207" />
            </View>
            <View className="flex-1">
              <Text className="text-2xl font-black text-brand-black">
                {form.isAddingVariantsMode
                  ? "Agregar Variaciones"
                  : "Nuevo Producto"}
              </Text>
              <Text className="text-brand-gray text-xs mt-0.5">
                Registra un producto simple o configura sus variaciones de color
                y acabado con stock independiente
              </Text>
            </View>
          </View>

          {form.errorMessage && (
            <View className="flex-row items-center bg-red-50 border border-red-200 p-3.5 rounded-xl mb-6">
              <AlertCircle size={18} color="#DC2626" />
              <Text className="text-red-700 text-xs ml-2.5 flex-1 font-medium">
                {form.errorMessage}
              </Text>
            </View>
          )}

          {/* Campo Nombre del Producto */}
          <View className="mb-5">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Nombre del Producto *
            </Text>
            <TextInput
              value={form.name}
              onChangeText={form.setName}
              placeholder="Ej: Bomba delantera 3D"
              placeholderTextColor="#9CA3AF"
              className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm focus:border-brand-black"
            />
          </View>

          <ProductBrandMotoSection
            brand={form.brand}
            onChangeBrand={form.setBrand}
            onToggleBrand={form.toggleSuggestedBrand}
            motorcycleReference={form.motorcycleReference}
            onChangeMotorcycleReference={form.setMotorcycleReference}
          />

          {/* Selector de Tipo: Producto Único vs Con Variaciones */}
          <View className="mb-6">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Tipo de Registro
            </Text>
            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => form.selectMode(false)}
                className={`flex-1 py-3 px-4 rounded-xl border flex-row items-center justify-center cursor-pointer transition-all ${
                  !form.hasVariants
                    ? "bg-brand-black border-brand-black"
                    : "bg-gray-50 border-brand-border hover:bg-gray-100"
                }`}
              >
                <Boxes
                  size={16}
                  color={!form.hasVariants ? "#EAD32D" : "#6B7280"}
                />
                <Text
                  className={`font-bold text-xs ml-2 ${
                    !form.hasVariants ? "text-white" : "text-brand-gray"
                  }`}
                >
                  Producto Único
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => form.selectMode(true)}
                className={`flex-1 py-3 px-4 rounded-xl border flex-row items-center justify-center cursor-pointer transition-all ${
                  form.hasVariants
                    ? "bg-brand-black border-brand-black"
                    : "bg-gray-50 border-brand-border hover:bg-gray-100"
                }`}
              >
                <Layers
                  size={16}
                  color={form.hasVariants ? "#EAD32D" : "#6B7280"}
                />
                <Text
                  className={`font-bold text-xs ml-2 ${
                    form.hasVariants ? "text-white" : "text-brand-gray"
                  }`}
                >
                  Con Variaciones (Colores / Acabados)
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {!form.hasVariants ? (
            <SimpleProductFields
              initialCost={form.initialCost}
              onChangeInitialCost={form.setInitialCost}
              salePrice={form.salePrice}
              onChangeSalePrice={form.setSalePrice}
              initialQuantity={form.initialQuantity}
              onChangeInitialQuantity={form.setInitialQuantity}
            />
          ) : (
            <VariantsBatchEditor
              baseCost={form.baseCost}
              onChangeBaseCost={form.setBaseCost}
              baseSalePrice={form.baseSalePrice}
              onChangeBaseSalePrice={form.setBaseSalePrice}
              onApplyBasePrices={form.handleApplyBasePrices}
              variantRows={form.variantRows}
              onAddVariantRow={form.handleAddVariantRow}
              onRemoveVariantRow={form.handleRemoveVariantRow}
              onUpdateVariantRow={form.handleUpdateVariantRow}
            />
          )}

          {/* Botones de Acción */}
          <View className="flex-row items-center gap-3 pt-4 border-t border-brand-border">
            <TouchableOpacity
              onPress={() => router.back()}
              disabled={form.isSubmitting}
              className="flex-1 py-3.5 rounded-xl border border-brand-border bg-gray-50 hover:bg-gray-100 items-center justify-center transition-all cursor-pointer"
            >
              <Text className="text-brand-black font-semibold text-sm">
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={form.handleCreateProduct}
              disabled={form.isSubmitting}
              className="flex-1 py-3.5 rounded-xl bg-brand-gold hover:bg-brand-goldHover items-center justify-center shadow-sm transition-all cursor-pointer"
            >
              {form.isSubmitting ? (
                <ActivityIndicator color="#111111" size="small" />
              ) : (
                <Text className="text-brand-black font-black text-sm">
                  {form.hasVariants
                    ? `Guardar ${form.variantRows.length} ${
                        form.variantRows.length === 1
                          ? "Variación"
                          : "Variaciones"
                      }`
                    : "Guardar Producto"}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
