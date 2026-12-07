import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService, ProductInventoryItem } from "@/features/products/services/productService";
import { inventoryService } from "@/features/inventory/services/inventoryService";
import { MovementType } from "@/types/database";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Boxes,
  DollarSign,
  ShieldAlert,
} from "lucide-react-native";

interface SelectedProductItem {
  product_id: string;
  product_name: string;
  current_stock: number;
  current_cost: number;
  quantity: string;
  unit_cost: string;
}

export default function NewMovementScreen() {
  const { type } = useLocalSearchParams<{ type?: MovementType }>();
  const { role } = useAuth();

  const [movementType, setMovementType] = useState<MovementType>(type || "receipt");
  const [warehouseId, setWarehouseId] = useState<string>("");
  const [warehouseName, setWarehouseName] = useState<string>("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const [catalog, setCatalog] = useState<ProductInventoryItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<SelectedProductItem[]>([]);
  const [activePicker, setActivePicker] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Regla estricta: Solo Administrador y Personal de bodega pueden registrar movimientos
  const canRegister = role === "admin" || role === "warehouse";

  useEffect(() => {
    if (!canRegister) {
      setIsLoading(false);
      return;
    }

    const loadInitialData = async () => {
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
        setErrorMessage(err?.message || "Error al inicializar datos del movimiento.");
      } finally {
        setIsLoading(false);
      }
    };

    loadInitialData();
  }, [canRegister]);

  const handleAddItem = (product: ProductInventoryItem) => {
    if (selectedItems.some((item) => item.product_id === product.product_id)) {
      Alert.alert("Aviso", "Este producto ya está incluido en el movimiento actual.");
      return;
    }

    setSelectedItems([
      ...selectedItems,
      {
        product_id: product.product_id,
        product_name: product.product_variant
          ? `${product.product_name} (${product.product_variant})`
          : product.product_name,
        current_stock: Number(product.quantity),
        current_cost: Number(product.average_cost),
        quantity: "",
        unit_cost: movementType === "receipt" ? "" : String(product.average_cost),
      },
    ]);
    setActivePicker(false);
  };

  const handleRemoveItem = (productId: string) => {
    setSelectedItems(selectedItems.filter((it) => it.product_id !== productId));
  };

  const handleUpdateItem = (
    productId: string,
    field: "quantity" | "unit_cost",
    value: string
  ) => {
    setSelectedItems(
      selectedItems.map((it) =>
        it.product_id === productId ? { ...it, [field]: value } : it
      )
    );
  };

  const handleSubmit = async () => {
    setErrorMessage(null);

    if (selectedItems.length === 0) {
      setErrorMessage("Debe seleccionar al menos un producto para registrar el movimiento.");
      return;
    }

    // Validar justificación para ajustes
    if (movementType === "adjustment_in" || movementType === "adjustment_out") {
      if (!notes.trim()) {
        setErrorMessage("Para ajustes de inventario, la justificación en las notas es obligatoria.");
        return;
      }
    }

    // Validar cantidades y costos
    for (const it of selectedItems) {
      const qty = parseFloat(it.quantity);
      if (isNaN(qty) || qty <= 0) {
        setErrorMessage(`Ingrese una cantidad válida mayor a cero para ${it.product_name}.`);
        return;
      }

      // Validar salidas contra existencias
      if (movementType === "issue" || movementType === "adjustment_out") {
        if (qty > it.current_stock) {
          setErrorMessage(
            `No es posible despachar ${qty} unidades de "${it.product_name}". Las existencias disponibles son ${it.current_stock}.`
          );
          return;
        }
      }

      if (movementType === "receipt") {
        const cost = parseFloat(it.unit_cost);
        if (isNaN(cost) || cost < 0) {
          setErrorMessage(`Ingrese un costo unitario válido de entrada para ${it.product_name}.`);
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      // Generar clave de idempotencia única
      const idempotencyKey = `mov-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

      const itemsPayload = selectedItems.map((it) => ({
        product_id: it.product_id,
        quantity: parseFloat(it.quantity),
        unit_cost: it.unit_cost ? parseFloat(it.unit_cost) : undefined,
      }));

      await inventoryService.createInventoryMovement({
        movement_type: movementType,
        warehouse_id: warehouseId,
        reference: reference.trim(),
        notes: notes.trim(),
        idempotency_key: idempotencyKey,
        items: itemsPayload,
      });

      Alert.alert(
        "Movimiento Registrado",
        "El movimiento de inventario ha sido procesado de manera transaccional y las existencias han sido actualizadas.",
        [{ text: "Aceptar", onPress: () => router.replace("/inventory") }]
      );
    } catch (err: any) {
      setErrorMessage(err?.message || "Ocurrió un error al procesar el movimiento.");
      setIsSubmitting(false);
    }
  };

  const getMovementTitle = () => {
    switch (movementType) {
      case "receipt":
        return "Entrada de Inventario";
      case "issue":
        return "Salida de Inventario";
      case "adjustment_in":
        return "Ajuste Positivo (+)";
      case "adjustment_out":
        return "Ajuste Negativo (-)";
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

        {/* Encabezado */}
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <Text className="text-xl font-black text-brand-black mb-1">
            {getMovementTitle()}
          </Text>
          <Text className="text-brand-gray text-xs mb-4">
            Bodega: <Text className="font-semibold text-brand-black">{warehouseName}</Text>
          </Text>

          {/* Selector de tipo de movimiento */}
          <View className="flex-row flex-wrap gap-2 mb-4">
            <TouchableOpacity
              onPress={() => setMovementType("receipt")}
              className={`px-3 py-2 rounded-xl flex-row items-center ${
                movementType === "receipt" ? "bg-brand-black" : "bg-gray-100"
              }`}
            >
              <ArrowDownLeft
                size={14}
                color={movementType === "receipt" ? "#FFFFFF" : "#121212"}
              />
              <Text
                className={`text-xs font-bold ml-1.5 ${
                  movementType === "receipt" ? "text-white" : "text-brand-black"
                }`}
              >
                Entrada
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setMovementType("issue")}
              className={`px-3 py-2 rounded-xl flex-row items-center ${
                movementType === "issue" ? "bg-brand-black" : "bg-gray-100"
              }`}
            >
              <ArrowUpRight
                size={14}
                color={movementType === "issue" ? "#FFFFFF" : "#121212"}
              />
              <Text
                className={`text-xs font-bold ml-1.5 ${
                  movementType === "issue" ? "text-white" : "text-brand-black"
                }`}
              >
                Salida
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setMovementType("adjustment_in")}
              className={`px-3 py-2 rounded-xl flex-row items-center ${
                movementType === "adjustment_in" ? "bg-brand-black" : "bg-gray-100"
              }`}
            >
              <ArrowLeftRight
                size={14}
                color={movementType === "adjustment_in" ? "#FFFFFF" : "#121212"}
              />
              <Text
                className={`text-xs font-bold ml-1.5 ${
                  movementType === "adjustment_in" ? "text-white" : "text-brand-black"
                }`}
              >
                Ajuste (+)
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setMovementType("adjustment_out")}
              className={`px-3 py-2 rounded-xl flex-row items-center ${
                movementType === "adjustment_out" ? "bg-brand-black" : "bg-gray-100"
              }`}
            >
              <ArrowLeftRight
                size={14}
                color={movementType === "adjustment_out" ? "#FFFFFF" : "#121212"}
              />
              <Text
                className={`text-xs font-bold ml-1.5 ${
                  movementType === "adjustment_out" ? "text-white" : "text-brand-black"
                }`}
              >
                Ajuste (-)
              </Text>
            </TouchableOpacity>
          </View>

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

        {/* Error Alert */}
        {errorMessage && (
          <View className="flex-row items-center bg-red-50 border border-red-200 p-3.5 rounded-xl mb-4">
            <AlertTriangle size={18} color="#DC2626" />
            <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">
              {errorMessage}
            </Text>
          </View>
        )}

        {/* Lista de Productos Incluidos */}
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <View className="flex-row items-center justify-between mb-4">
            <Text className="text-base font-black text-brand-black">
              Productos Incluidos ({selectedItems.length})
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

          {/* Modal / Selector Rápido de Productos */}
          {activePicker && (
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
                    <Text className="text-brand-gray text-[10px] mt-0.5">
                      Stock: {Number(prod.quantity).toFixed(0)} | Costo Prom: ${Number(prod.average_cost).toLocaleString()}
                    </Text>
                  </View>
                  <Plus size={16} color="#DC2626" />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Items Seleccionados */}
          {selectedItems.length === 0 ? (
            <View className="py-8 items-center justify-center">
              <Boxes size={32} color="#9CA3AF" />
              <Text className="text-brand-gray text-xs mt-2 text-center">
                Presione "Agregar Producto" para incluir artículos en este movimiento.
              </Text>
            </View>
          ) : (
            selectedItems.map((item) => (
              <View
                key={item.product_id}
                className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 mb-3"
              >
                <View className="flex-row items-center justify-between mb-2">
                  <Text className="text-brand-black font-bold text-sm flex-1 mr-2">
                    {item.product_name}
                  </Text>
                  <TouchableOpacity onPress={() => handleRemoveItem(item.product_id)}>
                    <Trash2 size={16} color="#DC2626" />
                  </TouchableOpacity>
                </View>

                <View className="flex-row items-center gap-2 mb-2">
                  <Text className="text-[11px] text-brand-gray">
                    Disponibles: <Text className="font-bold text-brand-black">{item.current_stock}</Text>
                  </Text>
                  <Text className="text-[11px] text-brand-gray">|</Text>
                  <Text className="text-[11px] text-brand-gray">
                    Costo Actual: <Text className="font-bold text-brand-black">${item.current_cost.toLocaleString()}</Text>
                  </Text>
                </View>

                <View className="flex-row gap-3">
                  <View className="flex-1">
                    <Text className="text-[10px] font-bold text-brand-black uppercase mb-1">
                      Cantidad *
                    </Text>
                    <TextInput
                      value={item.quantity}
                      onChangeText={(val) => handleUpdateItem(item.product_id, "quantity", val)}
                      placeholder="0.00"
                      keyboardType="numeric"
                      className="border border-brand-border rounded-lg px-3 py-2 bg-white text-brand-black text-xs"
                    />
                  </View>

                  {(movementType === "receipt" || movementType === "adjustment_in") && (
                    <View className="flex-1">
                      <Text className="text-[10px] font-bold text-brand-black uppercase mb-1">
                        Costo Unitario *
                      </Text>
                      <TextInput
                        value={item.unit_cost}
                        onChangeText={(val) => handleUpdateItem(item.product_id, "unit_cost", val)}
                        placeholder="0.00"
                        keyboardType="numeric"
                        className="border border-brand-border rounded-lg px-3 py-2 bg-white text-brand-black text-xs"
                      />
                    </View>
                  )}
                </View>
              </View>
            ))
          )}
        </View>

        {/* Botón Final de Confirmación */}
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
                Confirmar y Registrar Movimiento
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
