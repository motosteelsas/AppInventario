import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from "lucide-react-native";
import { SelectDropdown, DropdownOption } from "@/components/SelectDropdown";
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

export const INVENTORY_SORT_OPTIONS: Array<DropdownOption<InventorySortOption>> = [
  { label: "Alfabético Ascendente (A → Z)", value: "name_asc" },
  { label: "Alfabético Descendente (Z → A)", value: "name_desc" },
  { label: "Stock Ascendente", value: "stock_asc", description: "De menor a mayor stock" },
  { label: "Stock Descendente", value: "stock_desc", description: "De mayor a menor stock" },
  { label: "Costo Ascendente", value: "cost_asc", description: "De menor a mayor costo" },
  { label: "Costo Descendente", value: "cost_desc", description: "De mayor a menor costo" },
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
    if (cleanBrand && !(item.product_brand || "").toLowerCase().includes(cleanBrand)) {
      return false;
    }
    if (
      cleanMoto &&
      !(item.motorcycle_reference || "").toLowerCase().includes(cleanMoto)
    ) {
      return false;
    }
    const hasVariant = Boolean(item.product_variant && item.product_variant.trim() !== "");
    if (filters.variantMode === "simple" && hasVariant) return false;
    if (filters.variantMode === "variant" && !hasVariant) return false;
    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case "name_desc":
        return b.product_name.localeCompare(a.product_name, "es");
      case "stock_asc":
        return Number(a.quantity) - Number(b.quantity);
      case "stock_desc":
        return Number(b.quantity) - Number(a.quantity);
      case "cost_asc":
        return Number(a.average_cost) - Number(b.average_cost);
      case "cost_desc":
        return Number(b.average_cost) - Number(a.average_cost);
      case "sale_price_asc":
        return Number(a.sale_price || 0) - Number(b.sale_price || 0);
      case "sale_price_desc":
        return Number(b.sale_price || 0) - Number(a.sale_price || 0);
      case "name_asc":
      default:
        return a.product_name.localeCompare(b.product_name, "es");
    }
  });
}

interface InventoryFiltersPanelProps {
  brandFilter: string;
  motoRefFilter: string;
  variantMode: InventoryVariantFilter;
  sortBy: InventorySortOption;
  warehouseFilter?: string;
  warehouseOptions?: WarehouseFilterOption[];
  isOpen: boolean;
  onToggleOpen: () => void;
  onBrandChange: (value: string) => void;
  onMotoRefChange: (value: string) => void;
  onVariantModeChange: (value: InventoryVariantFilter) => void;
  onSortChange: (value: InventorySortOption) => void;
  onWarehouseChange?: (warehouseId: string) => void;
  onReset: () => void;
}

/**
 * Panel reutilizable de filtros por Bodega, Marca, Referencia de moto, Producto Único / Con Variante
 * y ordenamiento Ascendente / Descendente para Stock y Catálogo de Productos.
 */
export function InventoryFiltersPanel({
  brandFilter,
  motoRefFilter,
  variantMode,
  sortBy,
  warehouseFilter = "all",
  warehouseOptions = [],
  isOpen,
  onToggleOpen,
  onBrandChange,
  onMotoRefChange,
  onVariantModeChange,
  onSortChange,
  onWarehouseChange,
  onReset,
}: InventoryFiltersPanelProps) {
  const activeFilterCount =
    (brandFilter.trim() ? 1 : 0) +
    (motoRefFilter.trim() ? 1 : 0) +
    (variantMode !== "all" ? 1 : 0) +
    (sortBy !== "name_asc" ? 1 : 0) +
    (warehouseFilter !== "all" ? 1 : 0);

  return (
    <View className="bg-white rounded-2xl border border-brand-border p-3 mb-3 shadow-sm">
      <View className="flex-row items-center justify-between">
        <TouchableOpacity
          onPress={onToggleOpen}
          className="flex-row items-center flex-1"
        >
          <SlidersHorizontal size={15} color="#121212" />
          <Text className="text-xs font-black text-brand-black ml-2 uppercase tracking-wider">
            Filtros y Orden
          </Text>
          {activeFilterCount > 0 && (
            <View className="ml-2 px-2 py-0.5 rounded-full bg-brand-black">
              <Text className="text-brand-gold text-[10px] font-bold">
                {activeFilterCount}
              </Text>
            </View>
          )}
          <View className="ml-1.5">
            {isOpen ? (
              <ChevronUp size={15} color="#6B7280" />
            ) : (
              <ChevronDown size={15} color="#6B7280" />
            )}
          </View>
        </TouchableOpacity>

        {activeFilterCount > 0 && (
          <TouchableOpacity onPress={onReset} className="px-2 py-1">
            <Text className="text-red-600 text-[11px] font-bold">
              Limpiar filtros
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {isOpen && (
        <View className="mt-3 pt-3 border-t border-gray-100 gap-3">
          {/* Marca y Referencia de Moto */}
          <View className="flex-row flex-wrap gap-2">
            <View className="flex-1 min-w-[140px] flex-row items-center border border-brand-border bg-gray-50 rounded-xl px-2.5 py-2">
              <TextInput
                value={brandFilter}
                onChangeText={onBrandChange}
                placeholder="Marca (ej: Yamaha)..."
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-brand-black text-xs"
              />
              {brandFilter.length > 0 && (
                <TouchableOpacity onPress={() => onBrandChange("")}>
                  <X size={14} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>

            <View className="flex-1 min-w-[140px] flex-row items-center border border-brand-border bg-gray-50 rounded-xl px-2.5 py-2">
              <TextInput
                value={motoRefFilter}
                onChangeText={onMotoRefChange}
                placeholder="Ref. moto (ej: NS 200)..."
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-brand-black text-xs"
              />
              {motoRefFilter.length > 0 && (
                <TouchableOpacity onPress={() => onMotoRefChange("")}>
                  <X size={14} color="#9CA3AF" />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Filtro por Bodega (visible cuando hay múltiples bodegas) */}
          {warehouseOptions.length > 1 && onWarehouseChange && (
            <View>
              <Text className="text-[10px] font-bold text-brand-gray uppercase tracking-wider mb-1.5">
                Bodega
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                <TouchableOpacity
                  onPress={() => onWarehouseChange("all")}
                  className={`px-3 py-1.5 rounded-xl border ${
                    warehouseFilter === "all"
                      ? "bg-blue-700 border-blue-700"
                      : "bg-gray-50 border-brand-border"
                  }`}
                >
                  <Text
                    className={`text-[11px] font-bold ${
                      warehouseFilter === "all" ? "text-white" : "text-brand-black"
                    }`}
                  >
                    Todas las bodegas
                  </Text>
                </TouchableOpacity>
                {warehouseOptions.map((wh) => {
                  const active = warehouseFilter === wh.id;
                  return (
                    <TouchableOpacity
                      key={wh.id}
                      onPress={() => onWarehouseChange(wh.id)}
                      className={`px-3 py-1.5 rounded-xl border ${
                        active
                          ? "bg-blue-700 border-blue-700"
                          : "bg-gray-50 border-brand-border"
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-bold ${
                          active ? "text-white" : "text-brand-black"
                        }`}
                      >
                        {wh.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {/* Tipo de Producto + Orden */}
          <View className="gap-2.5 md:flex-row md:items-end">
            <View className="flex-1">
              <Text className="text-[10px] font-bold text-brand-gray uppercase tracking-wider mb-1.5">
                Tipo de Producto
              </Text>
              <View className="flex-row flex-wrap gap-1.5">
                {INVENTORY_VARIANT_FILTER_OPTIONS.map((opt) => {
                  const active = variantMode === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => onVariantModeChange(opt.value)}
                      className={`px-3 py-1.5 rounded-xl border ${
                        active
                          ? "bg-brand-black border-brand-black"
                          : "bg-gray-50 border-brand-border"
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-bold ${
                          active ? "text-brand-gold" : "text-brand-black"
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View className="md:w-64">
              <SelectDropdown
                label="Ordenar por"
                value={sortBy}
                options={INVENTORY_SORT_OPTIONS}
                onSelect={onSortChange}
              />
            </View>
          </View>
        </View>
      )}
    </View>
  );
}
