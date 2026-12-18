import { DropdownOption } from "@/components/SelectDropdown";
import {
  InventorySortOption,
  InventoryVariantFilter,
  ProductInventoryItem,
} from "@/features/products/services/productService";

export const INVENTORY_VARIANT_FILTER_OPTIONS: Array<{
  label: string;
  value: InventoryVariantFilter;
}> = [
  { label: "Todos", value: "all" },
  { label: "Producto Único", value: "simple" },
  { label: "Con Variante", value: "variant" },
];

export const INVENTORY_SORT_OPTIONS: Array<DropdownOption<InventorySortOption>> =
  [
    { label: "Alfabético Ascendente (A → Z)", value: "name_asc" },
    { label: "Alfabético Descendente (Z → A)", value: "name_desc" },
    {
      label: "Stock Ascendente",
      value: "stock_asc",
      description: "De menor a mayor stock",
    },
    {
      label: "Stock Descendente",
      value: "stock_desc",
      description: "De mayor a menor stock",
    },
    {
      label: "Costo Ascendente",
      value: "cost_asc",
      description: "De menor a mayor costo",
    },
    {
      label: "Costo Descendente",
      value: "cost_desc",
      description: "De mayor a menor costo",
    },
    {
      label: "Valor de Venta Ascendente",
      value: "sale_price_asc",
      description: "De menor a mayor precio de venta",
    },
    {
      label: "Valor de Venta Descendente",
      value: "sale_price_desc",
      description: "De mayor a menor precio de venta",
    },
  ];

export interface InventoryFilterValues {
  brandFilter: string;
  motoRefFilter: string;
  variantMode: InventoryVariantFilter;
  sortBy: InventorySortOption;
  warehouseFilter?: string;
}

export interface WarehouseStockSummary {
  warehouse_id: string;
  warehouse_name: string;
  quantity: number;
}

export interface WarehouseFilterOption {
  id: string;
  name: string;
}

const SORT_COMPARATORS: Record<
  InventorySortOption,
  (a: ProductInventoryItem, b: ProductInventoryItem) => number
> = {
  name_asc: (a, b) => a.product_name.localeCompare(b.product_name, "es"),
  name_desc: (a, b) => b.product_name.localeCompare(a.product_name, "es"),
  stock_asc: (a, b) => Number(a.quantity) - Number(b.quantity),
  stock_desc: (a, b) => Number(b.quantity) - Number(a.quantity),
  cost_asc: (a, b) => Number(a.average_cost) - Number(b.average_cost),
  cost_desc: (a, b) => Number(b.average_cost) - Number(a.average_cost),
  sale_price_asc: (a, b) =>
    Number(a.sale_price || 0) - Number(b.sale_price || 0),
  sale_price_desc: (a, b) =>
    Number(b.sale_price || 0) - Number(a.sale_price || 0),
};

/**
 * Extrae las bodegas activas únicas presentes en las filas de inventario.
 */
export function extractWarehouseOptions(
  items: ProductInventoryItem[],
  previous: WarehouseFilterOption[] = []
): WarehouseFilterOption[] {
  const map = new Map<string, WarehouseFilterOption>();
  for (const wh of previous) {
    if (wh.id) map.set(wh.id, wh);
  }
  for (const item of items) {
    if (item.warehouse_id && item.warehouse_name) {
      map.set(item.warehouse_id, {
        id: item.warehouse_id,
        name: item.warehouse_name,
      });
    }
  }
  return Array.from(map.values());
}

/**
 * Construye el desglose de unidades por bodega para cada product_id.
 */
export function buildWarehouseBreakdownByProduct(
  items: ProductInventoryItem[]
): Record<string, WarehouseStockSummary[]> {
  const result: Record<string, WarehouseStockSummary[]> = {};
  for (const item of items) {
    if (!item.warehouse_id) continue;
    if (!result[item.product_id]) {
      result[item.product_id] = [];
    }
    const existing = result[item.product_id].find(
      (w) => w.warehouse_id === item.warehouse_id
    );
    if (existing) {
      existing.quantity += Number(item.quantity || 0);
    } else {
      result[item.product_id].push({
        warehouse_id: item.warehouse_id,
        warehouse_name: item.warehouse_name || "Bodega",
        quantity: Number(item.quantity || 0),
      });
    }
  }
  return result;
}

/**
 * Consolida filas de inventario de un mismo producto en múltiples bodegas
 * en un único registro por product_id (sumando existencias y valor total).
 */
export function consolidateProductsById(
  items: ProductInventoryItem[]
): ProductInventoryItem[] {
  const byProduct = new Map<string, ProductInventoryItem>();

  for (const item of items) {
    const existing = byProduct.get(item.product_id);
    if (!existing) {
      byProduct.set(item.product_id, {
        ...item,
        quantity: Number(item.quantity || 0),
        average_cost: Number(item.average_cost || 0),
        total_value: Number(item.total_value || 0),
      });
      continue;
    }

    const nextQty = existing.quantity + Number(item.quantity || 0);
    const nextTotalValue = existing.total_value + Number(item.total_value || 0);
    const nextAvgCost =
      nextQty > 0
        ? nextTotalValue / nextQty
        : existing.average_cost || Number(item.average_cost || 0);

    byProduct.set(item.product_id, {
      ...existing,
      quantity: nextQty,
      total_value: nextTotalValue,
      average_cost: nextAvgCost,
    });
  }

  return Array.from(byProduct.values());
}

/**
 * Filters inventory rows by warehouse, brand, motorcycle reference, and variant presence,
 * then sorts according to the chosen comparator.
 */
export function applyInventoryFiltersAndSort(
  items: ProductInventoryItem[],
  filters: InventoryFilterValues
): ProductInventoryItem[] {
  const cleanBrand = filters.brandFilter.trim().toLowerCase();
  const cleanMoto = filters.motoRefFilter.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (
      filters.warehouseFilter &&
      filters.warehouseFilter !== "all" &&
      item.warehouse_id !== filters.warehouseFilter
    ) {
      return false;
    }
    if (
      cleanBrand &&
      !(item.product_brand || "").toLowerCase().includes(cleanBrand)
    ) {
      return false;
    }
    if (
      cleanMoto &&
      !(item.motorcycle_reference || "").toLowerCase().includes(cleanMoto)
    ) {
      return false;
    }
    const hasVariant = Boolean(
      item.product_variant && item.product_variant.trim() !== ""
    );
    if (filters.variantMode === "simple" && hasVariant) return false;
    if (filters.variantMode === "variant" && !hasVariant) return false;
    return true;
  });

  const comparator = SORT_COMPARATORS[filters.sortBy] ?? SORT_COMPARATORS.name_asc;
  return [...filtered].sort(comparator);
}
