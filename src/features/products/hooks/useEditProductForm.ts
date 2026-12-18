import { useEffect, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import { useFeedback } from "@/context/FeedbackContext";
import { productService } from "@/features/products/services/productService";

/**
 * Loads existing product metadata, checks RBAC edit permissions, validates edits,
 * and submits updates for a single product record.
 */
export function useEditProductForm() {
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

  // Admin, Supervisor y Bodega pueden modificar datos de productos
  const isAuthorized = hasPermission(role, "products:edit");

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
        setErrorMessage(
          err?.message || "Error al cargar los datos del producto."
        );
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
      setErrorMessage(
        "El precio de venta debe ser un número válido mayor o igual a 0."
      );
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

  return {
    isAuthorized,
    isLoading,
    isSubmitting,
    errorMessage,
    name,
    setName,
    brand,
    setBrand,
    motorcycleReference,
    setMotorcycleReference,
    variant,
    setVariant,
    salePrice,
    setSalePrice,
    handleUpdate,
  };
}
