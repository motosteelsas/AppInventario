import { useEffect, useState } from "react";
import { router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import { inventoryService } from "@/features/inventory/services/inventoryService";
import {
  productService,
  ProductInventoryItem,
} from "@/features/products/services/productService";
import { returnService } from "@/features/returns/services/returnService";
import { consolidateProductsById } from "@/utils/inventoryFilters";
import {
  CATALOG_PICKER_FETCH_LIMIT,
  useCatalogSearch,
} from "@/hooks/useCatalogSearch";
import { useFeedback } from "@/context/FeedbackContext";
import { ReturnCondition, ReturnOwner, ReturnPlatform } from "@/types/database";

export interface SelectedReturnItem {
  product_id: string;
  product_name: string;
  quantity: string;
}

export const SUGGESTED_REASONS = [
  "No entregó transportadora",
  "Cliente canceló pedido",
  "Incompatibilidad / No le sirvió",
  "Producto defectuoso / Garantía",
];

/**
 * Manages initial catalog/warehouse loading, owner/condition inventory rules,
 * returned items selection, validation, and submission for new returns.
 */
export function useNewReturnForm() {
  const { role } = useAuth();
  const { showToast } = useFeedback();
  const canRegister = hasPermission(role, "returns:operate");

  const [warehouseId, setWarehouseId] = useState("");
  const [warehouseName, setWarehouseName] = useState("");
  const [owner, setOwner] = useState<ReturnOwner | null>(null);
  const [platform, setPlatform] = useState<ReturnPlatform | null>(null);
  const [condition, setCondition] = useState<ReturnCondition>("good");
  const [restockToInventory, setRestockToInventory] = useState(true);
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const {
    catalog,
    isSearchingCatalog,
    setInitialCatalog,
    handleCatalogSearchChange,
  } = useCatalogSearch({
    transform: consolidateProductsById,
  });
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
          productService.getProductsWithInventory(undefined, {
            limit: CATALOG_PICKER_FETCH_LIMIT,
          }),
        ]);
        if (wh) {
          setWarehouseId(wh.id);
          setWarehouseName(wh.name);
        }
        setInitialCatalog(products);
      } catch (err: any) {
        setErrorMessage(
          err?.message || "Error al cargar catálogo para devolución."
        );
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
      setErrorMessage("Este producto ya está incluido en la devolución.");
      return;
    }

    setSelectedItems((prev) => [
      ...prev,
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
    setSelectedItems((prev) =>
      prev.map((it) =>
        it.product_id === productId ? { ...it, quantity: qty } : it
      )
    );
  };

  const handleRemoveItem = (productId: string) => {
    setSelectedItems((prev) =>
      prev.filter((it) => it.product_id !== productId)
    );
  };

  const handleSubmit = async () => {
    setErrorMessage(null);

    if (!owner) {
      setErrorMessage(
        "Seleccione a quién pertenece el producto devuelto (MotoSteel o Jhon)."
      );
      return;
    }

    if (!platform) {
      setErrorMessage(
        "Seleccione la plataforma de origen de la devolución."
      );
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
        setErrorMessage(
          `Ingrese una cantidad válida mayor a cero para ${it.product_name}.`
        );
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
      showToast(`Devolución (${owner}) registrada correctamente.`, "success");
      router.back();
    } catch (err: any) {
      setErrorMessage(err?.message || "No se pudo registrar la devolución.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    canRegister,
    warehouseName,
    owner,
    platform,
    setPlatform,
    condition,
    restockToInventory,
    setRestockToInventory,
    reason,
    setReason,
    notes,
    setNotes,
    catalog,
    isSearchingCatalog,
    handleCatalogSearchChange,
    selectedItems,
    activePicker,
    togglePicker: () => setActivePicker((prev) => !prev),
    isLoading,
    isSubmitting,
    errorMessage,
    handleSelectOwner,
    handleSelectCondition,
    handleAddItem,
    handleUpdateQty,
    handleRemoveItem,
    handleSubmit,
  };
}
