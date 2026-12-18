import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import { useFeedback } from "@/context/FeedbackContext";
import {
  ProductDetail,
  ProductInventoryItem,
  productService,
} from "@/features/products/services/productService";

export interface ProductInventoryTotals {
  quantity: number;
  average_cost: number;
}

/**
 * Loads a product's metadata, inventory totals across warehouses, and historical movements,
 * and handles logical deletion (soft delete) and restoration actions.
 */
export function useProductDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const { showToast } = useFeedback();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [movements, setMovements] = useState<any[]>([]);
  const [inventoryInfo, setInventoryInfo] =
    useState<ProductInventoryTotals | null>(null);
  const [warehouseStocks, setWarehouseStocks] = useState<
    ProductInventoryItem[]
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canEdit = hasPermission(role, "products:edit");
  const canDelete = hasPermission(role, "products:delete");

  const loadProductData = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const fetchInventoryForProduct =
        typeof productService.getProductInventoryById === "function"
          ? productService.getProductInventoryById(id)
          : productService
              .getProductsWithInventory()
              .then((list) => list.filter((i) => i.product_id === id));

      const [prod, movs, matchingInv] = await Promise.all([
        productService.getProductById(id),
        productService.getProductMovements(id),
        fetchInventoryForProduct,
      ]);
      setProduct(prod);
      setMovements(movs);

      if (matchingInv.length > 0) {
        const totalQty = matchingInv.reduce(
          (sum, row) => sum + Number(row.quantity || 0),
          0
        );
        const totalVal = matchingInv.reduce(
          (sum, row) =>
            sum + Number(row.quantity || 0) * Number(row.average_cost || 0),
          0
        );
        const avgCost =
          totalQty > 0
            ? totalVal / totalQty
            : Number(matchingInv[0].average_cost || 0);
        setInventoryInfo({
          quantity: totalQty,
          average_cost: avgCost,
        });
        setWarehouseStocks(matchingInv.filter((w) => Boolean(w.warehouse_id)));
      }
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Error al cargar los datos del producto."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProductData();
  }, [id]);

  const executeDelete = async () => {
    try {
      setIsDeleting(true);
      setErrorMessage(null);
      await productService.deleteProduct(id);
      router.replace("/products");
    } catch (err: any) {
      setErrorMessage(err?.message || "Error al eliminar el producto.");
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const handleRestore = async () => {
    if (!id) return;
    try {
      setIsRestoring(true);
      setErrorMessage(null);
      await productService.restoreProduct(id);
      showToast("Producto restaurado correctamente.", "success");
      await loadProductData();
    } catch (err: any) {
      const msg = err?.message || "Error al restaurar el producto.";
      setErrorMessage(msg);
      showToast(msg, "error");
    } finally {
      setIsRestoring(false);
    }
  };

  return {
    product,
    movements,
    inventoryInfo,
    warehouseStocks,
    isLoading,
    isDeleting,
    isRestoring,
    confirmingDelete,
    errorMessage,
    canEdit,
    canDelete,
    requestDelete: () => setConfirmingDelete(true),
    cancelDelete: () => setConfirmingDelete(false),
    executeDelete,
    handleRestore,
  };
}
