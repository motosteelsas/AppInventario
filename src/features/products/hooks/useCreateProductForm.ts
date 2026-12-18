import { useState, useEffect } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useFeedback } from "@/context/FeedbackContext";
import {
  productService,
  ProductVariantInput,
} from "@/features/products/services/productService";
import {
  VariantRow,
  createEmptyVariantRow,
} from "@/features/products/constants/productPresets";

function parseNonNegativeNumber(raw: string): number | null {
  const parsed = raw.trim() ? parseFloat(raw) : 0;
  if (isNaN(parsed) || parsed < 0) return null;
  return parsed;
}

/**
 * Manages state, URL param hydration, row operations, validation, and
 * submission for creating either a single product or a batch of variants.
 */
export function useCreateProductForm() {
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
    createEmptyVariantRow(),
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (params.name) setName(String(params.name));
    if (params.brand) setBrand(String(params.brand));
    if (params.motorcycleReference) {
      setMotorcycleReference(String(params.motorcycleReference));
    }
    if (params.withVariants === "1") setHasVariants(true);
  }, [params.name, params.brand, params.motorcycleReference, params.withVariants]);

  const selectMode = (withVariants: boolean) => {
    setHasVariants(withVariants);
    setErrorMessage(null);
  };

  const toggleSuggestedBrand = (suggested: string) => {
    const isActive = brand.trim().toLowerCase() === suggested.toLowerCase();
    setBrand(isActive ? "" : suggested);
  };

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
      createEmptyVariantRow(presetName, baseCost, baseSalePrice),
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

  const submitSingleProduct = async () => {
    const parsedCost = parseNonNegativeNumber(initialCost);
    const parsedSalePrice = parseNonNegativeNumber(salePrice);
    const parsedQty = parseNonNegativeNumber(initialQuantity);

    if (parsedCost === null) {
      setErrorMessage(
        "El valor del costo debe ser un número válido mayor o igual a 0."
      );
      return;
    }
    if (parsedSalePrice === null) {
      setErrorMessage(
        "El precio de venta debe ser un número válido mayor o igual a 0."
      );
      return;
    }
    if (parsedQty === null) {
      setErrorMessage(
        "La cantidad en stock debe ser un número válido mayor o igual a 0."
      );
      return;
    }
    if (parsedQty > 0 && parsedCost <= 0) {
      setErrorMessage(
        "Si ingresa existencias iniciales, debe especificar el valor del costo unitario."
      );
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
  };

  const submitVariantBatch = async () => {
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
        setErrorMessage(
          `La variación #${i + 1} debe tener un nombre (ej: Cromada, Negro-Azul).`
        );
        return;
      }

      const key = vName.toLowerCase();
      if (seenNames.has(key)) {
        setErrorMessage(`La variación "${vName}" está duplicada.`);
        return;
      }
      seenNames.add(key);

      const pCost = parseNonNegativeNumber(row.initialCost);
      const pSale = parseNonNegativeNumber(row.salePrice);
      const pQty = parseNonNegativeNumber(row.initialQuantity);

      if (pCost === null) {
        setErrorMessage(`Costo inválido en la variación "${vName}".`);
        return;
      }
      if (pSale === null) {
        setErrorMessage(`Precio de venta inválido en la variación "${vName}".`);
        return;
      }
      if (pQty === null) {
        setErrorMessage(
          `Cantidad en stock inválida en la variación "${vName}".`
        );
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
        err?.message ||
          "Ocurrió un error al registrar las variaciones del producto."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateProduct = async () => {
    if (!name.trim()) {
      setErrorMessage("El nombre del producto es obligatorio.");
      return;
    }

    setErrorMessage(null);
    if (!hasVariants) {
      await submitSingleProduct();
      return;
    }
    await submitVariantBatch();
  };

  return {
    isAddingVariantsMode: Boolean(params.name),
    name,
    setName,
    brand,
    setBrand,
    motorcycleReference,
    setMotorcycleReference,
    hasVariants,
    selectMode,
    toggleSuggestedBrand,
    initialCost,
    setInitialCost,
    salePrice,
    setSalePrice,
    initialQuantity,
    setInitialQuantity,
    baseCost,
    setBaseCost,
    baseSalePrice,
    setBaseSalePrice,
    variantRows,
    handleAddVariantRow,
    handleRemoveVariantRow,
    handleUpdateVariantRow,
    handleApplyBasePrices,
    handleCreateProduct,
    isSubmitting,
    errorMessage,
  };
}
