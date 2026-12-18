import {
  InventorySortOption,
  ProductInventoryItem,
} from "@/features/products/services/productService";

export interface GroupedProduct {
  key: string;
  baseName: string;
  brand: string | null;
  motorcycleReference: string | null;
  items: ProductInventoryItem[];
  totalQuantity: number;
  hasVariants: boolean;
}

/**
 * Formatea valores monetarios en pesos colombianos (COP) sin decimales.
 */
export function formatProductCurrency(val: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(val);
}

/**
 * Agrupa filas de inventario por nombre base + marca + referencia de moto
 * para presentar variaciones bajo una sola tarjeta ordenada según el criterio activo.
 */
export function groupProductsByVariant(
  filteredProducts: ProductInventoryItem[],
  sortBy: InventorySortOption
): GroupedProduct[] {
  const map = new Map<string, GroupedProduct>();

  for (const item of filteredProducts) {
    const normalized = [
      item.product_name.trim().toLowerCase(),
      (item.product_brand || "").trim().toLowerCase(),
      (item.motorcycle_reference || "").trim().toLowerCase(),
    ].join("|");
    const existing = map.get(normalized);
    if (existing) {
      existing.items.push(item);
      existing.totalQuantity += Number(item.quantity || 0);
      existing.hasVariants = true;
    } else {
      map.set(normalized, {
        key: normalized + "-" + item.product_id,
        baseName: item.product_name,
        brand: item.product_brand || null,
        motorcycleReference: item.motorcycle_reference || null,
        items: [item],
        totalQuantity: Number(item.quantity || 0),
        hasVariants: Boolean(item.product_variant),
      });
    }
  }

  const groups = Array.from(map.values());
  return groups.sort((a, b) => {
    switch (sortBy) {
      case "name_desc":
        return b.baseName.localeCompare(a.baseName, "es");
      case "stock_asc":
        return a.totalQuantity - b.totalQuantity;
      case "stock_desc":
        return b.totalQuantity - a.totalQuantity;
      case "cost_asc":
        return (
          Math.min(...a.items.map((it) => Number(it.average_cost))) -
          Math.min(...b.items.map((it) => Number(it.average_cost)))
        );
      case "cost_desc":
        return (
          Math.max(...b.items.map((it) => Number(it.average_cost))) -
          Math.max(...a.items.map((it) => Number(it.average_cost)))
        );
      case "sale_price_asc":
        return (
          Math.min(...a.items.map((it) => Number(it.sale_price || 0))) -
          Math.min(...b.items.map((it) => Number(it.sale_price || 0)))
        );
      case "sale_price_desc":
        return (
          Math.max(...b.items.map((it) => Number(it.sale_price || 0))) -
          Math.max(...a.items.map((it) => Number(it.sale_price || 0)))
        );
      case "name_asc":
      default:
        return a.baseName.localeCompare(b.baseName, "es");
    }
  });
}
