import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { ChevronDown, ChevronUp, SlidersHorizontal, X } from "lucide-react-native";
import { SelectDropdown } from "@/components/SelectDropdown";
import {
  InventorySortOption,
  InventoryVariantFilter,
} from "@/features/products/services/productService";
import {
  INVENTORY_SORT_OPTIONS,
  INVENTORY_VARIANT_FILTER_OPTIONS,
  WarehouseFilterOption,
} from "@/utils/inventoryFilters";

export {
  INVENTORY_SORT_OPTIONS,
  INVENTORY_VARIANT_FILTER_OPTIONS,
  applyInventoryFiltersAndSort,
  buildWarehouseBreakdownByProduct,
  consolidateProductsById,
  extractWarehouseOptions,
  type InventoryFilterValues,
  type WarehouseFilterOption,
  type WarehouseStockSummary,
} from "@/utils/inventoryFilters";

interface ClearableFilterInputProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
}

function ClearableFilterInput({
  value,
  onChangeText,
  placeholder,
}: ClearableFilterInputProps) {
  return (
    <View className="flex-1 min-w-[140px] flex-row items-center border border-brand-border bg-gray-50 rounded-xl px-2.5 py-2">
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9CA3AF"
        className="flex-1 text-brand-black text-xs"
      />
      {value.length > 0 && (
        <TouchableOpacity onPress={() => onChangeText("")}>
          <X size={14} color="#9CA3AF" />
        </TouchableOpacity>
      )}
    </View>
  );
}

interface FilterChipOption<T extends string> {
  value: T;
  label: string;
}

interface FilterChipGroupProps<T extends string> {
  label: string;
  options: FilterChipOption<T>[];
  selectedValue: T;
  onSelect: (value: T) => void;
  activeBgClass: string;
  activeTextClass: string;
}

function FilterChipGroup<T extends string>({
  label,
  options,
  selectedValue,
  onSelect,
  activeBgClass,
  activeTextClass,
}: FilterChipGroupProps<T>) {
  return (
    <View>
      <Text className="text-[10px] font-bold text-brand-gray uppercase tracking-wider mb-1.5">
        {label}
      </Text>
      <View className="flex-row flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = selectedValue === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => onSelect(opt.value)}
              className={`px-3 py-1.5 rounded-xl border ${
                active ? activeBgClass : "bg-gray-50 border-brand-border"
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  active ? activeTextClass : "text-brand-black"
                }`}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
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

  const warehouseChipOptions: FilterChipOption<string>[] = [
    { value: "all", label: "Todas las bodegas" },
    ...warehouseOptions.map((wh) => ({ value: wh.id, label: wh.name })),
  ];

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
          <View className="flex-row flex-wrap gap-2">
            <ClearableFilterInput
              value={brandFilter}
              onChangeText={onBrandChange}
              placeholder="Marca (ej: Yamaha)..."
            />
            <ClearableFilterInput
              value={motoRefFilter}
              onChangeText={onMotoRefChange}
              placeholder="Ref. moto (ej: NS 200)..."
            />
          </View>

          {warehouseOptions.length > 1 && onWarehouseChange && (
            <FilterChipGroup
              label="Bodega"
              options={warehouseChipOptions}
              selectedValue={warehouseFilter}
              onSelect={onWarehouseChange}
              activeBgClass="bg-blue-700 border-blue-700"
              activeTextClass="text-white"
            />
          )}

          <View className="gap-2.5 md:flex-row md:items-end">
            <View className="flex-1">
              <FilterChipGroup
                label="Tipo de Producto"
                options={INVENTORY_VARIANT_FILTER_OPTIONS}
                selectedValue={variantMode}
                onSelect={onVariantModeChange}
                activeBgClass="bg-brand-black border-brand-black"
                activeTextClass="text-brand-gold"
              />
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
