import React, { useState, useEffect } from "react";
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
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService } from "@/features/products/services/productService";
import { useFeedback } from "@/context/FeedbackContext";
import { Edit3, AlertCircle, ArrowLeft, ShieldAlert, Tag, Layers } from "lucide-react-native";

export default function EditProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const { showToast } = useFeedback();
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [motorcycleReference, setMotorcycleReference] = useState("");
  const [variant, setVariant] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Regla estricta: Solo el Administrador puede modificar datos generales
  const isAuthorized = role === "admin";

  useEffect(() => {
    if (!isAuthorized) {
      setIsLoading(false);
      return;
    }

    const loadProduct = async () => {
      if (!id) return;
      try {
        setIsLoading(true);
        const prod = await productService.getProductById(id);
        if (prod) {
          setName(prod.name);
          setBrand(prod.brand || "");
          setMotorcycleReference(prod.motorcycle_reference || "");
          setVariant(prod.variant || "");
          setSalePrice(prod.sale_price ? String(prod.sale_price) : "0");
        }
      } catch (err: any) {
        setErrorMessage(err?.message || "Error al cargar los datos del producto.");
      } finally {
        setIsLoading(false);
      }
    };

    loadProduct();
  }, [id, isAuthorized]);

  const handleUpdate = async () => {
    if (!name.trim()) {
      setErrorMessage("El nombre del producto es obligatorio.");
      return;
    }

    const parsedSalePrice = salePrice.trim() ? parseFloat(salePrice) : 0;
    if (isNaN(parsedSalePrice) || parsedSalePrice < 0) {
      setErrorMessage("El precio de venta debe ser un número válido mayor o igual a 0.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await productService.updateProduct(
        id,
        name,
        undefined,
        parsedSalePrice,
        variant,
        brand,
        motorcycleReference
      );
      showToast("Producto actualizado correctamente.", "success");
      router.back();
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Ocurrió un error al actualizar los datos del producto."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isAuthorized) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ShieldAlert size={48} color="#DC2626" />
        <Text className="text-brand-black font-black text-xl mt-3 text-center">
          Acceso Restringido
        </Text>
        <Text className="text-brand-gray text-xs text-center mt-1 mb-6">
          Solo los usuarios con rol de Administrador tienen autorización para modificar datos de productos.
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
        <ActivityIndicator size="large" color="#EAD32D" />
        <Text className="text-brand-gray text-xs mt-3">Cargando datos...</Text>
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
        className="w-full max-w-2xl mx-auto p-4 md:p-8"
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center mb-6 self-start px-3 py-1.5 rounded-xl bg-white border border-brand-border hover:bg-gray-50 cursor-pointer"
        >
          <ArrowLeft size={18} color="#111111" />
          <Text className="text-brand-black font-bold text-xs ml-2">
            Volver al Detalle
          </Text>
        </TouchableOpacity>

        <View className="bg-white p-6 md:p-8 rounded-2xl border border-brand-border shadow-sm">
          <View className="flex-row items-center mb-6 pb-4 border-b border-brand-border">
            <View className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 items-center justify-center mr-3">
              <Edit3 size={20} color="#A16207" />
            </View>
            <View className="flex-1">
              <Text className="text-xl font-black text-brand-black">
                Editar Producto
              </Text>
              <Text className="text-brand-gray text-xs">
                Modifique el nombre, la variación o el precio de venta
              </Text>
            </View>
          </View>

          {errorMessage && (
            <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
              <AlertCircle size={18} color="#DC2626" />
              <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">
                {errorMessage}
              </Text>
            </View>
          )}

          {/* Campo Nombre */}
          <View className="mb-4">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Nombre del Producto *
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Ej: Bomba delantera 3D"
              placeholderTextColor="#9CA3AF"
              className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm focus:border-brand-black"
            />
          </View>

          {/* Campos Marca y Referencia de Moto */}
          <View className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <View>
              <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
                Marca de la Moto (Opcional)
              </Text>
              <TextInput
                value={brand}
                onChangeText={setBrand}
                placeholder="Ej: Yamaha, Bajaj, Universal..."
                placeholderTextColor="#9CA3AF"
                className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm focus:border-brand-black"
              />
            </View>

            <View>
              <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
                Referencia de la Moto (Opcional)
              </Text>
              <TextInput
                value={motorcycleReference}
                onChangeText={setMotorcycleReference}
                placeholder="Ej: Pulsar NS 200, FZ 2.0..."
                placeholderTextColor="#9CA3AF"
                className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm focus:border-brand-black"
              />
            </View>
          </View>

          {/* Campo Variación */}
          <View className="mb-4">
            <View className="flex-row items-center mb-2">
              <Layers size={14} color="#A16207" className="mr-1" />
              <Text className="text-xs font-bold text-brand-black uppercase tracking-wider">
                Variación / Color (Opcional)
              </Text>
            </View>
            <TextInput
              value={variant}
              onChangeText={setVariant}
              placeholder="Ej: Cromada, Negra, Negro-Azul..."
              placeholderTextColor="#9CA3AF"
              className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm focus:border-brand-black"
            />
          </View>

          {/* Campo Precio de Venta */}
          <View className="mb-6">
            <View className="flex-row items-center mb-2">
              <Tag size={14} color="#A16207" className="mr-1" />
              <Text className="text-xs font-bold text-brand-black uppercase tracking-wider">
                Precio de Venta ($)
              </Text>
            </View>
            <TextInput
              value={salePrice}
              onChangeText={setSalePrice}
              placeholder="0"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm font-semibold focus:border-brand-black"
            />
          </View>

          {/* Botones */}
          <View className="flex-row items-center gap-3 pt-4 border-t border-brand-border">
            <TouchableOpacity
              onPress={() => router.back()}
              disabled={isSubmitting}
              className="flex-1 py-3.5 rounded-xl border border-brand-border bg-gray-50 hover:bg-gray-100 items-center justify-center cursor-pointer"
            >
              <Text className="text-brand-black font-semibold text-sm">
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleUpdate}
              disabled={isSubmitting}
              className="flex-1 py-3.5 rounded-xl bg-brand-gold hover:bg-brand-goldHover items-center justify-center cursor-pointer"
            >
              {isSubmitting ? (
                <ActivityIndicator color="#111111" size="small" />
              ) : (
                <Text className="text-brand-black font-black text-sm">
                  Guardar Cambios
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
