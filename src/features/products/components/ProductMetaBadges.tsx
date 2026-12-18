import React from "react";
import { Text, View } from "react-native";
import { WarehouseStockSummary } from "@/utils/inventoryFilters";

interface ProductBrandMotoBadgesProps {
  brand?: string | null;
  motorcycleReference?: string | null;
}

/**
 * Chips descriptivos de marca y referencia de moto asociados al repuesto.
 */
export function ProductBrandMotoBadges({
  brand,
  motorcycleReference,
}: ProductBrandMotoBadgesProps) {
  if (!brand && !motorcycleReference) return null;

  return (
    <View className="flex-row items-center flex-wrap gap-1.5 mt-1">
      {brand ? (
        <View className="px-2 py-0.5 rounded bg-gray-100">
          <Text className="text-[10px] font-bold text-brand-black">{brand}</Text>
        </View>
      ) : null}
      {motorcycleReference ? (
        <View className="px-2 py-0.5 rounded bg-amber-50">
          <Text className="text-[10px] font-bold text-amber-900">
            {motorcycleReference}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

interface ProductWarehouseChipsProps {
  productId: string;
  warehouses?: WarehouseStockSummary[];
  fullWidth?: boolean;
}

/**
 * Desglose de existencias por bodega cuando el artículo opera en más de una sede.
 */
export function ProductWarehouseChips({
  productId,
  warehouses,
  fullWidth = false,
}: ProductWarehouseChipsProps) {
  if (!warehouses || warehouses.length <= 1) return null;

  return (
    <View
      className={`${
        fullWidth ? "w-full pt-2 mt-1 border-gray-200/70" : "mt-2.5 pt-2 border-gray-100"
      } flex-row flex-wrap gap-1.5 border-t`}
    >
      {warehouses.map((wh) => (
        <View
          key={`${productId}-wh-${wh.warehouse_id}`}
          className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200"
        >
          <Text className="text-[10px] font-bold text-blue-800">
            {wh.warehouse_name}: {Math.round(wh.quantity)} unid.
          </Text>
        </View>
      ))}
    </View>
  );
}
