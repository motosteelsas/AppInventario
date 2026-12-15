import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Modal,
  Pressable,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService, ProductInventoryItem } from "@/features/products/services/productService";
import { inventoryService, WarehouseItem } from "@/features/inventory/services/inventoryService";
import { MovementType } from "@/types/database";
import { CatalogPicker } from "@/components/CatalogPicker";
import { SelectDropdown } from "@/components/SelectDropdown";
import { useFeedback } from "@/context/FeedbackContext";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  ArrowRightLeft,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Boxes,
  ShieldAlert,
  Warehouse,
} from "lucide-react-native";

type ExtendedMovementMode = MovementType | "transfer";

interface SelectedProductItem {
  product_id: string;
  product_name: string;
  current_stock: number;
  current_cost: number;
  quantity: string;
  unit_cost: string;
}

export default function NewMovementScreen() {
  const { type } = useLocalSearchParams<{ type?: ExtendedMovementMode }>();
  const { role } = useAuth();
  const { showToast } = useFeedback();

  const [movementType, setMovementType] = useState<ExtendedMovementMode>(type || "receipt");
  const [warehouses, setWarehouses] = useState<WarehouseItem[]>([]);
  const [warehouseId, setWarehouseId] = useState<string>("");
  const [warehouseName, setWarehouseName] = useState<string>("");
  const [toWarehouseId, setToWarehouseId] = useState<string>("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const [catalog, setCatalog] = useState<ProductInventoryItem[]>([]);
  const [selectedItems, setSelectedItems] = useState<SelectedProductItem[]>([]);
  const [activePicker, setActivePicker] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Modal de creación rápida de bodega (solo Admin)
  const [warehouseModalOpen, setWarehouseModalOpen] = useState(false);
  const [newWarehouseName, setNewWarehouseName] = useState("");
  const [newWarehouseDesc, setNewWarehouseDesc] = useState("");
  const [isCreatingWarehouse, setIsCreatingWarehouse] = useState(false);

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
        const warehousesPromise =
          typeof inventoryService.getActiveWarehouses === "function"
            ? Promise.resolve(inventoryService.getActiveWarehouses()).catch(() => [])
            : Promise.resolve([]);

        const [wh, activeList, products] = await Promise.all([
          inventoryService.getDefaultWarehouse(),
          warehousesPromise,
          productService.getProductsWithInventory(),
        ]);

        const resolvedList: WarehouseItem[] =
          activeList && activeList.length > 0
            ? activeList
            : wh
              ? [wh as WarehouseItem]
              : [];

        setWarehouses(resolvedList);
        const defaultWh = wh || resolvedList[0];
        if (defaultWh) {
          setWarehouseId(defaultWh.id);
          setWarehouseName(defaultWh.name);
        }
        if (resolvedList.length > 1) {
          const secondWh = resolvedList.find((w) => w.id !== (defaultWh?.id ?? ""));
          if (secondWh) setToWarehouseId(secondWh.id);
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

  // Catálogo filtrado por la bodega seleccionada/origen cuando existen múltiples bodegas
  const warehouseCatalog = useMemo(() => {
    if (!warehouseId) return catalog;
    const forWh = catalog.filter((item) => !item.warehouse_id || item.warehouse_id === warehouseId);
    return forWh.length > 0 ? forWh : catalog;
  }, [catalog, warehouseId]);

  const warehouseOptions = useMemo(
    () =>
      warehouses.map((w) => ({
        label: w.name,
        value: w.id,
        description: w.description || undefined,
      })),
    [warehouses]
  );

  const handleSelectSourceWarehouse = (nextId: string) => {
    setWarehouseId(nextId);
    const found = warehouses.find((w) => w.id === nextId);
    if (found) setWarehouseName(found.name);
    // Actualizar stock actual de items seleccionados según la bodega elegida
    setSelectedItems((prev) =>
      prev.map((item) => {
        const match = catalog.find(
          (c) =>
            c.product_id === item.product_id &&
            (!c.warehouse_id || c.warehouse_id === nextId)
        );
        return match
          ? {
              ...item,
              current_stock: Number(match.quantity),
              current_cost: Number(match.average_cost),
            }
          : item;
      })
    );
  };

  const handleCreateWarehouse = async () => {
    if (!newWarehouseName.trim()) {
      setErrorMessage("Ingrese un nombre para la nueva bodega.");
      return;
    }
    setIsCreatingWarehouse(true);
    try {
      const created = await inventoryService.createWarehouse(
        newWarehouseName,
        newWarehouseDesc
      );
      const updatedList = [...warehouses, created];
      setWarehouses(updatedList);
      if (movementType === "transfer" && !toWarehouseId) {
        setToWarehouseId(created.id);
      } else if (updatedList.length > 1) {
        setToWarehouseId(created.id);
      }
      setWarehouseModalOpen(false);
      setNewWarehouseName("");
      setNewWarehouseDesc("");
      showToast(`Bodega "${created.name}" creada correctamente.`, "success");
    } catch (err: any) {
      setErrorMessage(err?.message || "No se pudo crear la bodega.");
    } finally {
      setIsCreatingWarehouse(false);
    }
  };

  const handleAddItem = (product: ProductInventoryItem) => {
    if (selectedItems.some((item) => item.product_id === product.product_id)) {
      setErrorMessage("Este producto ya está incluido en el movimiento actual.");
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

    if (movementType === "transfer") {
      if (!warehouseId || !toWarehouseId) {
        setErrorMessage("Debe seleccionar bodega origen y bodega destino para trasladar.");
        return;
      }
      if (warehouseId === toWarehouseId) {
        setErrorMessage("La bodega origen y la bodega destino deben ser diferentes.");
        return;
      }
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

      // Validar salidas y traslados contra existencias de la bodega origen
      if (movementType === "issue" || movementType === "adjustment_out" || movementType === "transfer") {
        if (qty > it.current_stock) {
          setErrorMessage(
            `No es posible ${movementType === "transfer" ? "trasladar" : "despachar"} ${qty} unidades de "${it.product_name}". Las existencias disponibles son ${it.current_stock}.`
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

      if (movementType === "transfer") {
        await inventoryService.transferInventory({
          from_warehouse_id: warehouseId,
          to_warehouse_id: toWarehouseId,
          reference: reference.trim(),
          notes: notes.trim(),
          idempotency_key: idempotencyKey,
          items: selectedItems.map((it) => ({
            product_id: it.product_id,
            quantity: parseFloat(it.quantity),
          })),
        });
        showToast("Traslado entre bodegas registrado correctamente.", "success");
      } else {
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

        showToast("Movimiento de inventario registrado correctamente.", "success");
      }
      router.back();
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
      case "transfer":
        return "Traslado entre Bodegas";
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

            <TouchableOpacity
              onPress={() => setMovementType("transfer")}
              className={`px-3 py-2 rounded-xl flex-row items-center ${
                movementType === "transfer" ? "bg-blue-700" : "bg-gray-100"
              }`}
            >
              <ArrowRightLeft
                size={14}
                color={movementType === "transfer" ? "#FFFFFF" : "#121212"}
              />
              <Text
                className={`text-xs font-bold ml-1.5 ${
                  movementType === "transfer" ? "text-white" : "text-brand-black"
                }`}
              >
                Traslado
              </Text>
            </TouchableOpacity>
          </View>

          {/* Selectores de bodega para traslados o multi-bodega */}
          {movementType === "transfer" ? (
            <View className="mb-3 p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl gap-3">
              <View className="flex-row items-center justify-between">
                <View className="flex-row items-center">
                  <Warehouse size={15} color="#1D4ED8" />
                  <Text className="text-blue-900 font-bold text-xs ml-1.5">
                    Bodegas del Traslado
                  </Text>
                </View>
                {role === "admin" && (
                  <TouchableOpacity
                    onPress={() => setWarehouseModalOpen(true)}
                    className="bg-white border border-blue-300 px-2.5 py-1 rounded-lg flex-row items-center"
                  >
                    <Plus size={12} color="#1D4ED8" />
                    <Text className="text-blue-800 font-bold text-[11px] ml-1">
                      Nueva Bodega
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {warehouses.length < 2 ? (
                <Text className="text-amber-800 text-xs bg-amber-50 border border-amber-200 p-2.5 rounded-lg">
                  Solo hay {warehouses.length} bodega activa. Cree una segunda bodega para realizar traslados.
                </Text>
              ) : (
                <View className="gap-3 md:flex-row">
                  <View className="flex-1">
                    <SelectDropdown
                      label="Bodega Origen"
                      value={warehouseId || null}
                      options={warehouseOptions}
                      onSelect={handleSelectSourceWarehouse}
                      required
                    />
                  </View>
                  <View className="flex-1">
                    <SelectDropdown
                      label="Bodega Destino"
                      value={toWarehouseId || null}
                      options={warehouseOptions}
                      onSelect={setToWarehouseId}
                      required
                    />
                  </View>
                </View>
              )}
            </View>
          ) : warehouses.length > 1 ? (
            <View className="mb-3">
              <SelectDropdown
                label="Bodega"
                value={warehouseId || null}
                options={warehouseOptions}
                onSelect={handleSelectSourceWarehouse}
                required
              />
            </View>
          ) : null}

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
            <CatalogPicker
              catalog={warehouseCatalog}
              onSelect={handleAddItem}
              showStockMeta
            />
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
                {movementType === "transfer"
                  ? "Confirmar y Ejecutar Traslado"
                  : "Confirmar y Registrar Movimiento"}
              </Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Modal para crear una nueva bodega (Solo Admin) */}
      <Modal
        visible={warehouseModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!isCreatingWarehouse) setWarehouseModalOpen(false);
        }}
      >
        <Pressable
          onPress={() => !isCreatingWarehouse && setWarehouseModalOpen(false)}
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
              value={newWarehouseName}
              onChangeText={setNewWarehouseName}
              placeholder="Ej: Bodega Norte / Punto de Venta"
              placeholderTextColor="#9CA3AF"
              className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs mb-3"
            />

            <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1">
              Descripción (Opcional)
            </Text>
            <TextInput
              value={newWarehouseDesc}
              onChangeText={setNewWarehouseDesc}
              placeholder="Dirección o referencia interna"
              placeholderTextColor="#9CA3AF"
              className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs mb-4"
            />

            <View className="flex-row gap-2.5">
              <TouchableOpacity
                onPress={() => setWarehouseModalOpen(false)}
                disabled={isCreatingWarehouse}
                className="flex-1 py-3 rounded-xl border border-brand-border bg-gray-50 items-center justify-center"
              >
                <Text className="text-xs font-bold text-brand-black">Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateWarehouse}
                disabled={isCreatingWarehouse}
                className="flex-1 py-3 rounded-xl bg-brand-black items-center justify-center"
              >
                {isCreatingWarehouse ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="text-xs font-bold text-white">Crear Bodega</Text>
                )}
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}
