import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { inventoryService } from "@/features/inventory/services/inventoryService";
import { productService, ProductInventoryItem } from "@/features/products/services/productService";
import {
  RETURN_OWNERS,
  RETURN_PLATFORMS,
  returnService,
} from "@/features/returns/services/returnService";
import { SelectDropdown } from "@/components/SelectDropdown";
import { ReturnCondition, ReturnOwner, ReturnPlatform } from "@/types/database";
import {
  AlertTriangle,
  ArrowLeft,
  Boxes,
  CheckCircle2,
  Info,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react-native";

interface SelectedReturnItem {
  product_id: string;
  product_name: string;
  quantity: string;
}

const SUGGESTED_REASONS = [
  "No entregó transportadora",
  "Cliente canceló pedido",
  "Incompatibilidad / No le sirvió",
  "Producto defectuoso / Garantía",
];

export default function NewReturnScreen() {
  const { role } = useAuth();
  const canRegister = role === "admin" || role === "warehouse";

  const [warehouseId, setWarehouseId] = useState("");
  const [warehouseName, setWarehouseName] = useState("");
  const [owner, setOwner] = useState<ReturnOwner | null>(null);
  const [platform, setPlatform] = useState<ReturnPlatform | null>(null);
  const [condition, setCondition] = useState<ReturnCondition>("good");
  const [restockToInventory, setRestockToInventory] = useState(true);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const [catalog, setCatalog] = useState<ProductInventoryItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<SelectedReturnItem[]>([]);
  const [activePicker, setActivePicker] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!canRegister) {
      setIsLoading(false);
      return;
    }

    const loadInitial = async () => {
      try {
        setIsLoading(true);
        const [wh, products] = await Promise.all([
          inventoryService.getDefaultWarehouse(),
          productService.getProductsWithInventory(),
        ]);
        if (wh) {
          setWarehouseId(wh.id);
          setWarehouseName(wh.name);
        }
        setCatalog(products);
      } catch (err: any) {
        setErrorMessage(err?.message || "Error al cargar catálogo para devolución.");
      } finally {
        setIsLoading(false);
      }
    };

    loadInitial();
  }, [canRegister]);

  const canRestock = owner === "MotoSteel" && condition === "good";

  const handleSelectOwner = (nextOwner: ReturnOwner) => {
    setOwner(nextOwner);
    if (nextOwner !== "MotoSteel") {
      setRestockToInventory(false);
    }
  };

  const handleSelectCondition = (nextCondition: ReturnCondition) => {
    setCondition(nextCondition);
    if (nextCondition !== "good") {
      setRestockToInventory(false);
    }
  };

  const handleAddItem = (product: ProductInventoryItem) => {
    if (selectedItems.some((it) => it.product_id === product.product_id)) {
      Alert.alert("Aviso", "Este producto ya está incluido en la devolución.");
      return;
    }

    setSelectedItems([
      ...selectedItems,
      {
        product_id: product.product_id,
        product_name: product.product_variant
          ? `${product.product_name} (${product.product_variant})`
          : product.product_name,
        quantity: "1",
      },
    ]);
    setActivePicker(false);
  };

  const handleUpdateQty = (productId: string, qty: string) => {
    setSelectedItems(
      selectedItems.map((it) =>
        it.product_id === productId ? { ...it, quantity: qty } : it
      )
    );
  };

  const handleRemoveItem = (productId: string) => {
    setSelectedItems(selectedItems.filter((it) => it.product_id !== productId));
  };

  const handleSubmit = async () => {
    setErrorMessage(null);

    if (!owner) {
      setErrorMessage("Seleccione a quién pertenece el producto devuelto (MotoSteel o Jhon).");
      return;
    }

    if (!platform) {
      setErrorMessage("Seleccione la plataforma de origen de la devolución.");
      return;
    }

    if (selectedItems.length === 0) {
      setErrorMessage("Debe agregar al menos un producto devuelto.");
      return;
    }

    const parsedItems = [];
    for (const it of selectedItems) {
      const qty = parseFloat(it.quantity);
      if (isNaN(qty) || qty <= 0) {
        setErrorMessage(`Ingrese una cantidad válida mayor a cero para ${it.product_name}.`);
        return;
      }
      parsedItems.push({
        product_id: it.product_id,
        quantity: qty,
      });
    }

    setIsSubmitting(true);
    try {
      await returnService.createReturn({
        owner,
        platform,
        warehouse_id: warehouseId,
        condition,
        restock: canRestock ? restockToInventory : false,
        reason,
        notes,
        items: parsedItems,
      });
      router.back();
    } catch (err: any) {
      setErrorMessage(err?.message || "No se pudo registrar la devolución.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!canRegister) {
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

  if (isLoading) {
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

        {/* Encabezado y Selectores Principales */}
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <View className="flex-row items-center mb-1">
            <RotateCcw size={20} color="#A16207" />
            <Text className="text-xl font-black text-brand-black ml-2">
              Registrar Devolución
            </Text>
          </View>
          <Text className="text-brand-gray text-xs mb-4">
            Bodega de recepción:{" "}
            <Text className="font-semibold text-brand-black">{warehouseName}</Text>
          </Text>

          <View className="gap-4">
            {/* Dropdown Propietario: MotoSteel | Jhon */}
            <SelectDropdown<ReturnOwner>
              label="¿A quién pertenece el producto?"
              placeholder="Seleccione propietario (MotoSteel o Jhon)..."
              value={owner}
              required
              testID="return-owner-dropdown"
              options={RETURN_OWNERS.map((o) => ({
                label: o,
                value: o,
                description:
                  o === "MotoSteel"
                    ? "Inventario propio de Moto Steel (puede reingresar a stock)"
                    : "Mercancía perteneciente a Jhon (solo registro para entrega)",
              }))}
              onSelect={handleSelectOwner}
            />

            {/* Dropdown Plataforma */}
            <SelectDropdown<ReturnPlatform>
              label="Plataforma de origen"
              placeholder="Seleccione plataforma de venta..."
              value={platform}
              required
              testID="return-platform-dropdown"
              options={RETURN_PLATFORMS.map((p) => ({
                label: p,
                value: p,
              }))}
              onSelect={setPlatform}
            />

            {/* Condición del producto devuelto */}
            <View>
              <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
                Condición Física del Producto *
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {(
                  [
                    { id: "good", label: "Buen estado" },
                    { id: "damaged", label: "Dañado" },
                    { id: "incomplete", label: "Incompleto" },
                  ] as const
                ).map((c) => {
                  const active = condition === c.id;
                  return (
                    <TouchableOpacity
                      key={c.id}
                      onPress={() => handleSelectCondition(c.id)}
                      className={`px-3.5 py-2 rounded-xl border ${
                        active
                          ? "bg-brand-black border-brand-black"
                          : "bg-gray-50 border-brand-border"
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          active ? "text-brand-gold" : "text-brand-black"
                        }`}
                      >
                        {c.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Regla de impacto en inventario según propietario */}
            {owner === "Jhon" ? (
              <View className="flex-row items-center bg-blue-50 border border-blue-200 p-3.5 rounded-xl">
                <Info size={18} color="#2563EB" />
                <Text className="text-blue-800 text-xs ml-2 flex-1 font-medium">
                  Los productos de Jhon se registran únicamente para control y entrega; no modifican el stock de Moto Steel.
                </Text>
              </View>
            ) : owner === "MotoSteel" && condition === "good" ? (
              <View className="flex-row items-center justify-between bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl">
                <View className="flex-1 mr-3">
                  <Text className="text-emerald-900 font-bold text-xs">
                    Reingresar unidades al inventario vendible
                  </Text>
                  <Text className="text-emerald-700 text-[11px] mt-0.5">
                    Suma automáticamente al stock de MotoSteel mediante movimiento auditado.
                  </Text>
                </View>
                <Switch
                  value={restockToInventory}
                  onValueChange={setRestockToInventory}
                  trackColor={{ false: "#D1D5DB", true: "#059669" }}
                />
              </View>
            ) : owner === "MotoSteel" ? (
              <View className="flex-row items-center bg-amber-50 border border-amber-200 p-3.5 rounded-xl">
                <AlertTriangle size={18} color="#D97706" />
                <Text className="text-amber-800 text-xs ml-2 flex-1 font-medium">
                  Por su condición ({condition === "damaged" ? "dañado" : "incompleto"}), no se sumará automáticamente al stock vendible.
                </Text>
              </View>
            ) : null}

            {/* Motivo */}
            <View>
              <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
                Motivo de la Devolución (Opcional)
              </Text>
              <View className="flex-row flex-wrap gap-1.5 mb-2">
                {SUGGESTED_REASONS.map((preset) => (
                  <TouchableOpacity
                    key={preset}
                    onPress={() => setReason(preset)}
                    className={`px-2.5 py-1 rounded-full border ${
                      reason === preset
                        ? "bg-amber-100 border-amber-300"
                        : "bg-gray-50 border-brand-border"
                    }`}
                  >
                    <Text className="text-[11px] font-medium text-brand-black">
                      {preset}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder="Ej: Cliente canceló o transportadora no entregó..."
                placeholderTextColor="#9CA3AF"
                className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs"
              />
            </View>

            {/* Observaciones */}
            <View>
              <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
                Observaciones (Opcional)
              </Text>
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder="Detalles del estado del empaque o revisión..."
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={2}
                className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs"
              />
            </View>
          </View>
        </View>

        {errorMessage ? (
          <View className="flex-row items-center bg-red-50 border border-red-200 p-3.5 rounded-xl mb-4">
            <AlertTriangle size={18} color="#DC2626" />
            <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">
              {errorMessage}
            </Text>
          </View>
        ) : null}

        {/* Productos Devueltos */}
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-base font-black text-brand-black">
              Productos Devueltos ({selectedItems.length})
            </Text>
            <TouchableOpacity
              onPress={() => setActivePicker(!activePicker)}
              className="bg-brand-black px-3 py-1.5 rounded-xl flex-row items-center"
            >
              <Plus size={14} color="#FFFFFF" />
              <Text className="text-white font-bold text-xs ml-1">
                Agregar Producto
              </Text>
            </TouchableOpacity>
          </View>

          {activePicker ? (
            <View className="p-3 bg-gray-50 border border-brand-border rounded-xl mb-4">
              <Text className="text-xs font-bold text-brand-black mb-2 uppercase">
                Seleccione un producto del catálogo:
              </Text>
              {catalog.map((prod) => (
                <TouchableOpacity
                  key={prod.product_id}
                  onPress={() => handleAddItem(prod)}
                  className="py-2.5 px-3 bg-white rounded-lg border border-gray-200 mb-1.5 flex-row items-center justify-between"
                >
                  <View className="flex-1 mr-2">
                    <View className="flex-row items-center flex-wrap gap-1.5">
                      <Text className="text-brand-black font-semibold text-xs">
                        {prod.product_name}
                      </Text>
                      {prod.product_variant ? (
                        <View className="px-1.5 py-0.5 rounded bg-brand-black">
                          <Text className="text-brand-gold font-bold text-[10px]">
                            {prod.product_variant}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  <Plus size={16} color="#A16207" />
                </TouchableOpacity>
              ))}
            </View>
          ) : null}

          {selectedItems.length === 0 ? (
            <View className="py-8 items-center justify-center">
              <Boxes size={32} color="#9CA3AF" />
              <Text className="text-brand-gray text-xs mt-2 text-center">
                Presione "Agregar Producto" para incluir los artículos devueltos.
              </Text>
            </View>
          ) : (
            selectedItems.map((it) => (
              <View
                key={it.product_id}
                className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 mb-3"
              >
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-brand-black font-bold text-sm flex-1 mr-2">
                    {it.product_name}
                  </Text>
                  <TouchableOpacity onPress={() => handleRemoveItem(it.product_id)}>
                    <Trash2 size={16} color="#DC2626" />
                  </TouchableOpacity>
                </View>

                <View>
                  <Text className="text-[10px] font-bold text-brand-gray uppercase mb-1">
                    Cantidad Devuelta *
                  </Text>
                  <TextInput
                    value={it.quantity}
                    onChangeText={(txt) => handleUpdateQty(it.product_id, txt)}
                    placeholder="1"
                    keyboardType="numeric"
                    className="border border-brand-border rounded-lg px-3 py-2 bg-white text-brand-black text-xs font-bold"
                  />
                </View>
              </View>
            ))
          )}
        </View>

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={isSubmitting}
          className="bg-brand-gold py-4 rounded-2xl flex-row items-center justify-center shadow-md mb-8 active:bg-yellow-500"
        >
          {isSubmitting ? (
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
