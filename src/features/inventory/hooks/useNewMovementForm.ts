import { useEffect, useMemo, useRef, useState } from "react";
import { router } from "expo-router";
import {
  CATALOG_PICKER_FETCH_LIMIT,
  useCatalogSearch,
} from "@/hooks/useCatalogSearch";
import {
  productService,
  ProductInventoryItem,
} from "@/features/products/services/productService";
import {
  inventoryService,
  WarehouseItem,
} from "@/features/inventory/services/inventoryService";
import { MovementType } from "@/types/database";
import { MOVEMENT_TYPE_META } from "@/constants/movementTypes";
import { useFeedback } from "@/context/FeedbackContext";

export type ExtendedMovementMode = MovementType | "transfer";

export interface SelectedProductItem {
  product_id: string;
  product_name: string;
  current_stock: number;
  current_cost: number;
  quantity: string;
  unit_cost: string;
}

const MOVEMENT_TITLES: Record<ExtendedMovementMode, string> = {
  receipt: "Entrada de Inventario",
  issue: "Salida de Inventario",
  adjustment_in: MOVEMENT_TYPE_META.adjustment_in.fullLabel,
  adjustment_out: MOVEMENT_TYPE_META.adjustment_out.fullLabel,
  transfer: "Traslado entre Bodegas",
};

/**
 * Hook de estado, carga inicial, validaciones y envío transaccional
 * para entradas, salidas, ajustes y traslados entre bodegas.
 */
export function useNewMovementForm(
  initialType: ExtendedMovementMode | undefined,
  canRegister: boolean
) {
  const { showToast } = useFeedback();

  const [movementType, setMovementType] = useState<ExtendedMovementMode>(
    initialType || "receipt"
  );
  const [warehouses, setWarehouses] = useState<WarehouseItem[]>([]);
  const [warehouseId, setWarehouseId] = useState<string>("");
  const [warehouseName, setWarehouseName] = useState<string>("");
  const [toWarehouseId, setToWarehouseId] = useState<string>("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const warehouseIdRef = useRef<string>("");
  warehouseIdRef.current = warehouseId;
  const {
    catalog,
    isSearchingCatalog,
    setInitialCatalog,
    handleCatalogSearchChange,
  } = useCatalogSearch({
    getWarehouseId: () => warehouseIdRef.current || null,
  });
  const [selectedItems, setSelectedItems] = useState<SelectedProductItem[]>([]);
  const [activePicker, setActivePicker] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [warehouseModalOpen, setWarehouseModalOpen] = useState(false);
  const [newWarehouseName, setNewWarehouseName] = useState("");
  const [newWarehouseDesc, setNewWarehouseDesc] = useState("");
  const [isCreatingWarehouse, setIsCreatingWarehouse] = useState(false);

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
          productService.getProductsWithInventory(undefined, {
            limit: CATALOG_PICKER_FETCH_LIMIT,
          }),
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
          const secondWh = resolvedList.find(
            (w) => w.id !== (defaultWh?.id ?? "")
          );
          if (secondWh) setToWarehouseId(secondWh.id);
        }
        setInitialCatalog(products);
      } catch (err: any) {
        setErrorMessage(
          err?.message || "Error al inicializar datos del movimiento."
        );
      } finally {
        setIsLoading(false);
      }
    };

    loadInitialData();
  }, [canRegister]);

  const warehouseCatalog = useMemo(() => {
    if (!warehouseId) return catalog;
    const forWh = catalog.filter(
      (item) => !item.warehouse_id || item.warehouse_id === warehouseId
    );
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
      if ((movementType === "transfer" && !toWarehouseId) || updatedList.length > 1) {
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

    setSelectedItems((prev) => [
      ...prev,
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
    setSelectedItems((prev) => prev.filter((it) => it.product_id !== productId));
  };

  const handleUpdateItem = (
    productId: string,
    field: "quantity" | "unit_cost",
    value: string
  ) => {
    setSelectedItems((prev) =>
      prev.map((it) =>
        it.product_id === productId ? { ...it, [field]: value } : it
      )
    );
  };

  const validateBeforeSubmit = (): string | null => {
    if (selectedItems.length === 0) {
      return "Debe seleccionar al menos un producto para registrar el movimiento.";
    }

    if (movementType === "transfer") {
      if (!warehouseId || !toWarehouseId) {
        return "Debe seleccionar bodega origen y bodega destino para trasladar.";
      }
      if (warehouseId === toWarehouseId) {
        return "La bodega origen y la bodega destino deben ser diferentes.";
      }
    }

    if (
      (movementType === "adjustment_in" || movementType === "adjustment_out") &&
      !notes.trim()
    ) {
      return "Para ajustes de inventario, la justificación en las notas es obligatoria.";
    }

    for (const it of selectedItems) {
      const qty = parseFloat(it.quantity);
      if (isNaN(qty) || qty <= 0) {
        return `Ingrese una cantidad válida mayor a cero para ${it.product_name}.`;
      }

      if (
        (movementType === "issue" ||
          movementType === "adjustment_out" ||
          movementType === "transfer") &&
        qty > it.current_stock
      ) {
        const actionLabel = movementType === "transfer" ? "trasladar" : "despachar";
        return `No es posible ${actionLabel} ${qty} unidades de "${it.product_name}". Las existencias disponibles son ${it.current_stock}.`;
      }

      if (movementType === "receipt") {
        const cost = parseFloat(it.unit_cost);
        if (isNaN(cost) || cost < 0) {
          return `Ingrese un costo unitario válido de entrada para ${it.product_name}.`;
        }
      }
    }

    return null;
  };

  const handleSubmit = async () => {
    setErrorMessage(null);
    const validationError = validateBeforeSubmit();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setIsSubmitting(true);
    try {
      const idempotencyKey = `mov-${Date.now()}-${Math.random()
        .toString(36)
        .substring(2, 9)}`;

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
      setErrorMessage(
        err?.message || "Ocurrió un error al procesar el movimiento."
      );
      setIsSubmitting(false);
    }
  };

  return {
    movementTitle: MOVEMENT_TITLES[movementType],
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
  };
}
