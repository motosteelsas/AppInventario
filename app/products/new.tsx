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
import { productService, ProductVariantInput } from "@/features/products/services/productService";
import { router, useLocalSearchParams } from "expo-router";
import { useFeedback } from "@/context/FeedbackContext";
import {
  PackagePlus,
  AlertCircle,
  ArrowLeft,
  DollarSign,
  Boxes,
  Tag,
  Layers,
  Plus,
  Trash2,
  CopyCheck,
} from "lucide-react-native";

interface VariantRow {
  id: string;
  variant: string;
  initialCost: string;
  salePrice: string;
  initialQuantity: string;
}

const SUGGESTED_BRANDS = [
  "Universal",
  "Yamaha",
  "Bajaj",
  "Honda",
  "Suzuki",
  "AKT",
  "TVS",
  "Kawasaki",
  "KTM",
];

const SUGGESTED_VARIANTS = [
  "Cromada",
  "Negra",
  "Negro-Cromado",
  "Negro-Azul",
  "Negro-Rojo",
  "Negro-Dorado",
  "Dorada",
  "Plateada",
];

const createEmptyRow = (
  variant = "",
  initialCost = "",
  salePrice = ""
): VariantRow => ({
  id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  variant,
  initialCost,
  salePrice,
  initialQuantity: "",
});

export default function NewProductScreen() {
  const params = useLocalSearchParams<{
    name?: string;
    withVariants?: string;
    brand?: string;
    motorcycleReference?: string;
  }>();
  const { showToast } = useFeedback();

  const [name, setName] = useState(params.name ? String(params.name) : "");
  const [brand, setBrand] = useState(params.brand ? String(params.brand) : "");
  const [motorcycleReference, setMotorcycleReference] = useState(
    params.motorcycleReference ? String(params.motorcycleReference) : ""
  );
  const [hasVariants, setHasVariants] = useState(params.withVariants === "1");

  // Campos para producto único
  const [initialCost, setInitialCost] = useState("");
  const [salePrice, setSalePrice] = useState("");
  const [initialQuantity, setInitialQuantity] = useState("");

  // Campos para producto con variaciones
  const [baseCost, setBaseCost] = useState("");
  const [baseSalePrice, setBaseSalePrice] = useState("");
  const [variantRows, setVariantRows] = useState<VariantRow[]>([
    createEmptyRow(),
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (params.name) {
      setName(String(params.name));
    }
    if (params.brand) {
      setBrand(String(params.brand));
    }
    if (params.motorcycleReference) {
      setMotorcycleReference(String(params.motorcycleReference));
    }
    if (params.withVariants === "1") {
      setHasVariants(true);
    }
  }, [params.name, params.brand, params.motorcycleReference, params.withVariants]);

  const handleAddVariantRow = (presetName = "") => {
    // Evitar duplicados si viene de un chip rápido
    if (presetName) {
      const exists = variantRows.some(
        (r) => r.variant.trim().toLowerCase() === presetName.toLowerCase()
      );
      if (exists) return;

      // Si solo hay una fila y está vacía, llenarla en lugar de agregar otra
      if (variantRows.length === 1 && variantRows[0].variant.trim() === "") {
        setVariantRows([
          {
            ...variantRows[0],
            variant: presetName,
            initialCost: variantRows[0].initialCost || baseCost,
            salePrice: variantRows[0].salePrice || baseSalePrice,
          },
        ]);
        return;
      }
    }

    setVariantRows((prev) => [
      ...prev,
      createEmptyRow(presetName, baseCost, baseSalePrice),
    ]);
  };

  const handleRemoveVariantRow = (rowId: string) => {
    if (variantRows.length <= 1) return;
    setVariantRows((prev) => prev.filter((r) => r.id !== rowId));
  };

  const handleUpdateVariantRow = (
    rowId: string,
    field: keyof Omit<VariantRow, "id">,
    value: string
  ) => {
    setVariantRows((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
  };

  const handleApplyBasePrices = () => {
    if (!baseCost.trim() && !baseSalePrice.trim()) return;
    setVariantRows((prev) =>
      prev.map((row) => ({
        ...row,
        initialCost: baseCost.trim() ? baseCost : row.initialCost,
        salePrice: baseSalePrice.trim() ? baseSalePrice : row.salePrice,
      }))
    );
  };

  const handleCreateProduct = async () => {
    if (!name.trim()) {
      setErrorMessage("El nombre del producto es obligatorio.");
      return;
    }

    setErrorMessage(null);

    if (!hasVariants) {
      // Flujo Producto Único
      const parsedCost = initialCost.trim() ? parseFloat(initialCost) : 0;
      const parsedSalePrice = salePrice.trim() ? parseFloat(salePrice) : 0;
      const parsedQty = initialQuantity.trim() ? parseFloat(initialQuantity) : 0;

      if (isNaN(parsedCost) || parsedCost < 0) {
        setErrorMessage("El valor del costo debe ser un número válido mayor o igual a 0.");
        return;
      }
      if (isNaN(parsedSalePrice) || parsedSalePrice < 0) {
        setErrorMessage("El precio de venta debe ser un número válido mayor o igual a 0.");
        return;
      }
      if (isNaN(parsedQty) || parsedQty < 0) {
        setErrorMessage("La cantidad en stock debe ser un número válido mayor o igual a 0.");
        return;
      }
      if (parsedQty > 0 && parsedCost <= 0) {
        setErrorMessage("Si ingresa existencias iniciales, debe especificar el valor del costo unitario.");
        return;
      }

      setIsSubmitting(true);
      try {
        await productService.createProduct(
          name,
          undefined,
          parsedSalePrice,
          parsedCost,
          parsedQty,
          undefined,
          brand.trim() || undefined,
          motorcycleReference.trim() || undefined
        );
        showToast(`Producto "${name.trim()}" creado correctamente.`, "success");
        router.back();
      } catch (err: any) {
        setErrorMessage(
          err?.message || "Ocurrió un error al registrar el producto."
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // Flujo Producto con Variaciones
    if (variantRows.length === 0) {
      setErrorMessage("Debe agregar al menos una variación.");
      return;
    }

    const seenNames = new Set<string>();
    const parsedVariants: ProductVariantInput[] = [];

    for (let i = 0; i < variantRows.length; i++) {
      const row = variantRows[i];
      const vName = row.variant.trim();
      if (!vName) {
        setErrorMessage(`La variación #${i + 1} debe tener un nombre (ej: Cromada, Negro-Azul).`);
        return;
      }

      const key = vName.toLowerCase();
      if (seenNames.has(key)) {
        setErrorMessage(`La variación "${vName}" está duplicada.`);
        return;
      }
      seenNames.add(key);

      const pCost = row.initialCost.trim() ? parseFloat(row.initialCost) : 0;
      const pSale = row.salePrice.trim() ? parseFloat(row.salePrice) : 0;
      const pQty = row.initialQuantity.trim() ? parseFloat(row.initialQuantity) : 0;

      if (isNaN(pCost) || pCost < 0) {
        setErrorMessage(`Costo inválido en la variación "${vName}".`);
        return;
      }
      if (isNaN(pSale) || pSale < 0) {
        setErrorMessage(`Precio de venta inválido en la variación "${vName}".`);
        return;
      }
      if (isNaN(pQty) || pQty < 0) {
        setErrorMessage(`Cantidad en stock inválida en la variación "${vName}".`);
        return;
      }
      if (pQty > 0 && pCost <= 0) {
        setErrorMessage(
          `En la variación "${vName}", si ingresa stock inicial debe indicar un valor de costo mayor a 0.`
        );
        return;
      }

      parsedVariants.push({
        variant: vName,
        initial_cost: pCost,
        sale_price: pSale,
        initial_quantity: pQty,
      });
    }

    setIsSubmitting(true);
    try {
      await productService.createProductWithVariants(
        name,
        parsedVariants,
        brand.trim() || undefined,
        motorcycleReference.trim() || undefined
      );
      showToast(
        `${parsedVariants.length} variaciones registradas para "${name.trim()}".`,
        "success"
      );
      router.back();
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Ocurrió un error al registrar las variaciones del producto."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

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
                {params.name ? "Agregar Variaciones" : "Nuevo Producto"}
              </Text>
              <Text className="text-brand-gray text-xs mt-0.5">
                Registra un producto simple o configura sus variaciones de color y acabado con stock independiente
              </Text>
            </View>
          </View>

          {errorMessage && (
            <View className="flex-row items-center bg-red-50 border border-red-200 p-3.5 rounded-xl mb-6">
              <AlertCircle size={18} color="#DC2626" />
              <Text className="text-red-700 text-xs ml-2.5 flex-1 font-medium">
                {errorMessage}
              </Text>
            </View>
          )}

          {/* Campo Nombre del Producto */}
          <View className="mb-5">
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

          {/* Marca y Referencia de Moto */}
          <View className="mb-6 p-4 rounded-2xl bg-gray-50 border border-brand-border">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-3">
              Marca y Referencia de la Moto (Opcional)
            </Text>

            <View className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
              <View>
                <Text className="text-[11px] font-bold text-brand-gray uppercase mb-1.5">
                  Marca de la Moto
                </Text>
                <TextInput
                  value={brand}
                  onChangeText={setBrand}
                  placeholder="Ej: Yamaha, Bajaj, Honda, Universal..."
                  placeholderTextColor="#9CA3AF"
                  className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-white text-brand-black text-sm focus:border-brand-black"
                />
              </View>

              <View>
                <Text className="text-[11px] font-bold text-brand-gray uppercase mb-1.5">
                  Referencia de la Moto
                </Text>
                <TextInput
                  value={motorcycleReference}
                  onChangeText={setMotorcycleReference}
                  placeholder="Ej: Pulsar NS 200, FZ 2.0, NMAX 155..."
                  placeholderTextColor="#9CA3AF"
                  className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-white text-brand-black text-sm focus:border-brand-black"
                />
              </View>
            </View>

            <Text className="text-[10px] font-bold text-brand-gray uppercase mb-1.5">
              Marcas Frecuentes:
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {SUGGESTED_BRANDS.map((b) => {
                const active = brand.trim().toLowerCase() === b.toLowerCase();
                return (
                  <TouchableOpacity
                    key={b}
                    onPress={() => setBrand(active ? "" : b)}
                    className={`px-2.5 py-1 rounded-lg border ${
                      active
                        ? "bg-brand-black border-brand-black"
                        : "bg-white border-brand-border"
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-bold ${
                        active ? "text-brand-gold" : "text-brand-black"
                      }`}
                    >
                      {b}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Selector de Tipo: Producto Único vs Con Variaciones */}
          <View className="mb-6">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Tipo de Registro
            </Text>
            <View className="flex-row gap-3">
              <TouchableOpacity
                onPress={() => {
                  setHasVariants(false);
                  setErrorMessage(null);
                }}
                className={`flex-1 py-3 px-4 rounded-xl border flex-row items-center justify-center cursor-pointer transition-all ${
                  !hasVariants
                    ? "bg-brand-black border-brand-black"
                    : "bg-gray-50 border-brand-border hover:bg-gray-100"
                }`}
              >
                <Boxes size={16} color={!hasVariants ? "#EAD32D" : "#6B7280"} />
                <Text
                  className={`font-bold text-xs ml-2 ${
                    !hasVariants ? "text-white" : "text-brand-gray"
                  }`}
                >
                  Producto Único
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  setHasVariants(true);
                  setErrorMessage(null);
                }}
                className={`flex-1 py-3 px-4 rounded-xl border flex-row items-center justify-center cursor-pointer transition-all ${
                  hasVariants
                    ? "bg-brand-black border-brand-black"
                    : "bg-gray-50 border-brand-border hover:bg-gray-100"
                }`}
              >
                <Layers size={16} color={hasVariants ? "#EAD32D" : "#6B7280"} />
                <Text
                  className={`font-bold text-xs ml-2 ${
                    hasVariants ? "text-white" : "text-brand-gray"
                  }`}
                >
                  Con Variaciones (Colores / Acabados)
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* MODO 1: PRODUCTO ÚNICO */}
          {!hasVariants ? (
            <View className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              {/* 1. Valor Costo */}
              <View>
                <View className="flex-row items-center mb-2">
                  <DollarSign size={14} color="#16A34A" className="mr-1" />
                  <Text className="text-xs font-bold text-brand-black uppercase tracking-wider">
                    Valor Costo ($)
                  </Text>
                </View>
                <TextInput
                  value={initialCost}
                  onChangeText={setInitialCost}
                  placeholder="0"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm font-semibold focus:border-brand-black"
                />
                <Text className="text-[11px] text-brand-gray mt-1">Costo de compra unitario</Text>
              </View>

              {/* 2. Precio de Venta */}
              <View>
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
                <Text className="text-[11px] text-brand-gray mt-1">Precio sugerido al cliente</Text>
              </View>

              {/* 3. Cantidad en Stock */}
              <View>
                <View className="flex-row items-center mb-2">
                  <Boxes size={14} color="#111111" className="mr-1" />
                  <Text className="text-xs font-bold text-brand-black uppercase tracking-wider">
                    Cantidad en Stock
                  </Text>
                </View>
                <TextInput
                  value={initialQuantity}
                  onChangeText={setInitialQuantity}
                  placeholder="0"
                  placeholderTextColor="#9CA3AF"
                  keyboardType="numeric"
                  className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm font-semibold focus:border-brand-black"
                />
                <Text className="text-[11px] text-brand-gray mt-1">Unidades físicas disponibles</Text>
              </View>
            </View>
          ) : (
            /* MODO 2: CON VARIACIONES */
            <View className="mb-8">
              {/* Atajo para aplicar mismo costo y precio a todas las variaciones */}
              <View className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 mb-5">
                <Text className="text-xs font-bold text-amber-900 uppercase tracking-wider mb-1">
                  Valores base opcionales (ahorra tiempo)
                </Text>
                <Text className="text-[11px] text-amber-800 mb-3">
                  Si todas las variaciones tienen el mismo costo y precio de venta, escríbelos aquí y aplícalos con un clic.
                </Text>
                <View className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                  <View>
                    <Text className="text-[11px] font-bold text-brand-black mb-1">
                      Valor Costo base ($)
                    </Text>
                    <TextInput
                      value={baseCost}
                      onChangeText={setBaseCost}
                      placeholder="Ej: 45000"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      className="border border-amber-200 rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
                    />
                  </View>
                  <View>
                    <Text className="text-[11px] font-bold text-brand-black mb-1">
                      Precio Venta base ($)
                    </Text>
                    <TextInput
                      value={baseSalePrice}
                      onChangeText={setBaseSalePrice}
                      placeholder="Ej: 75000"
                      placeholderTextColor="#9CA3AF"
                      keyboardType="numeric"
                      className="border border-amber-200 rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
                    />
                  </View>
                  <TouchableOpacity
                    onPress={handleApplyBasePrices}
                    className="bg-brand-black py-2.5 px-4 rounded-xl flex-row items-center justify-center cursor-pointer hover:bg-neutral-800"
                  >
                    <CopyCheck size={15} color="#EAD32D" />
                    <Text className="text-white font-bold text-xs ml-2">
                      Aplicar a todas
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Chips rápidos de variaciones comunes */}
              <View className="mb-5">
                <Text className="text-[11px] font-bold text-brand-gray uppercase tracking-wider mb-2">
                  Agregar rápido (o escribe cualquier combinación abajo):
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  {SUGGESTED_VARIANTS.map((preset) => {
                    const alreadyAdded = variantRows.some(
                      (r) => r.variant.trim().toLowerCase() === preset.toLowerCase()
                    );
                    return (
                      <TouchableOpacity
                        key={preset}
                        onPress={() => handleAddVariantRow(preset)}
                        disabled={alreadyAdded}
                        className={`px-3 py-1.5 rounded-full border flex-row items-center cursor-pointer ${
                          alreadyAdded
                            ? "bg-amber-100 border-amber-300"
                            : "bg-gray-50 border-brand-border hover:border-brand-black"
                        }`}
                      >
                        <Plus size={12} color={alreadyAdded ? "#A16207" : "#4B5563"} />
                        <Text
                          className={`text-xs font-semibold ml-1 ${
                            alreadyAdded ? "text-amber-900" : "text-brand-black"
                          }`}
                        >
                          {preset}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Lista dinámica de filas de variaciones */}
              <View className="flex-row items-center justify-between mb-3">
                <Text className="text-xs font-bold text-brand-black uppercase tracking-wider">
                  Variaciones ({variantRows.length})
                </Text>
                <TouchableOpacity
                  onPress={() => handleAddVariantRow()}
                  className="flex-row items-center px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 cursor-pointer"
                >
                  <Plus size={14} color="#A16207" />
                  <Text className="text-amber-900 font-bold text-xs ml-1">
                    Agregar variación
                  </Text>
                </TouchableOpacity>
              </View>

              <View className="gap-3">
                {variantRows.map((row, idx) => (
                  <View
                    key={row.id}
                    className="p-4 rounded-2xl bg-gray-50 border border-brand-border"
                  >
                    <View className="flex-row items-center justify-between mb-3">
                      <View className="flex-row items-center">
                        <View className="w-6 h-6 rounded-full bg-brand-black items-center justify-center mr-2">
                          <Text className="text-brand-gold text-[11px] font-black">
                            {idx + 1}
                          </Text>
                        </View>
                        <Text className="text-xs font-bold text-brand-black">
                          Variación #{idx + 1}
                        </Text>
                      </View>
                      {variantRows.length > 1 && (
                        <TouchableOpacity
                          onPress={() => handleRemoveVariantRow(row.id)}
                          className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 cursor-pointer"
                        >
                          <Trash2 size={15} color="#DC2626" />
                        </TouchableOpacity>
                      )}
                    </View>

                    <View className="grid grid-cols-1 md:grid-cols-4 gap-3">
                      {/* Nombre de la variación */}
                      <View>
                        <Text className="text-[11px] font-bold text-brand-black mb-1">
                          Color / Acabado *
                        </Text>
                        <TextInput
                          value={row.variant}
                          onChangeText={(txt) =>
                            handleUpdateVariantRow(row.id, "variant", txt)
                          }
                          placeholder="Ej: Negro-Cromado"
                          placeholderTextColor="#9CA3AF"
                          className="border border-brand-border rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
                        />
                      </View>

                      {/* 1. Valor Costo */}
                      <View>
                        <Text className="text-[11px] font-bold text-brand-black mb-1">
                          Valor Costo ($)
                        </Text>
                        <TextInput
                          value={row.initialCost}
                          onChangeText={(txt) =>
                            handleUpdateVariantRow(row.id, "initialCost", txt)
                          }
                          placeholder="0"
                          placeholderTextColor="#9CA3AF"
                          keyboardType="numeric"
                          className="border border-brand-border rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
                        />
                      </View>

                      {/* 2. Precio de Venta */}
                      <View>
                        <Text className="text-[11px] font-bold text-brand-black mb-1">
                          Precio Venta ($)
                        </Text>
                        <TextInput
                          value={row.salePrice}
                          onChangeText={(txt) =>
                            handleUpdateVariantRow(row.id, "salePrice", txt)
                          }
                          placeholder="0"
                          placeholderTextColor="#9CA3AF"
                          keyboardType="numeric"
                          className="border border-brand-border rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
                        />
                      </View>

                      {/* 3. Stock Inicial */}
                      <View>
                        <Text className="text-[11px] font-bold text-brand-black mb-1">
                          Stock Inicial
                        </Text>
                        <TextInput
                          value={row.initialQuantity}
                          onChangeText={(txt) =>
                            handleUpdateVariantRow(row.id, "initialQuantity", txt)
                          }
                          placeholder="0"
                          placeholderTextColor="#9CA3AF"
                          keyboardType="numeric"
                          className="border border-brand-border rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
                        />
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Botones de Acción */}
          <View className="flex-row items-center gap-3 pt-4 border-t border-brand-border">
            <TouchableOpacity
              onPress={() => router.back()}
              disabled={isSubmitting}
              className="flex-1 py-3.5 rounded-xl border border-brand-border bg-gray-50 hover:bg-gray-100 items-center justify-center transition-all cursor-pointer"
            >
              <Text className="text-brand-black font-semibold text-sm">
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleCreateProduct}
              disabled={isSubmitting}
              className="flex-1 py-3.5 rounded-xl bg-brand-gold hover:bg-brand-goldHover items-center justify-center shadow-sm transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <ActivityIndicator color="#111111" size="small" />
              ) : (
                <Text className="text-brand-black font-black text-sm">
                  {hasVariants
                    ? `Guardar ${variantRows.length} ${
                        variantRows.length === 1 ? "Variación" : "Variaciones"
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
