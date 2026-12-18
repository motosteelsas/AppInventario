import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import {
  Boxes,
  ChevronRight,
  DollarSign,
  Layers,
  Package,
  Plus,
  RotateCcw,
  Tag,
  Trash2,
} from "lucide-react-native";
import { InactiveProductItem } from "@/features/products/services/productService";
import { WarehouseStockSummary } from "@/utils/inventoryFilters";
import {
  formatProductCurrency,
  GroupedProduct,
} from "@/features/products/utils/groupProducts";
import {
  ProductBrandMotoBadges,
  ProductWarehouseChips,
} from "@/features/products/components/ProductMetaBadges";
import { formatColombiaDate } from "@/utils/dateFormat";

interface ProductGroupCardProps {
  group: GroupedProduct;
  warehouseBreakdown: Record<string, WarehouseStockSummary[]>;
  canCreateProduct: boolean;
}

/**
 * Tarjeta de catálogo para un producto simple o agrupado con sus variaciones.
 */
export function ProductGroupCard({
  group,
  warehouseBreakdown,
  canCreateProduct,
}: ProductGroupCardProps) {
  if (!group.hasVariants && group.items.length === 1) {
    const prod = group.items[0];
    return (
      <TouchableOpacity
        onPress={() => router.push(`/products/${prod.product_id}`)}
        className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm hover:border-brand-black transition-all cursor-pointer"
      >
        <View className="flex-row items-center justify-between mb-2">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-9 h-9 rounded-xl bg-gray-100 items-center justify-center mr-3">
              <Package size={20} color="#121212" />
            </View>
            <View className="flex-1">
              <Text className="text-brand-black font-bold text-base" numberOfLines={1}>
                {prod.product_name}
              </Text>
              <ProductBrandMotoBadges
                brand={prod.product_brand}
                motorcycleReference={prod.motorcycle_reference}
              />
            </View>
          </View>
          <ChevronRight size={18} color="#9CA3AF" />
        </View>

        <View className="flex-row items-center justify-between pt-3 border-t border-gray-100 mt-1 flex-wrap gap-2">
          <View className="flex-row items-center">
            <DollarSign size={15} color="#16A34A" />
            <Text className="text-brand-gray text-xs ml-0.5">Costo Unit.:</Text>
            <Text className="text-brand-black font-semibold text-xs ml-1">
              {formatProductCurrency(Number(prod.average_cost))}
            </Text>
          </View>

          <View className="flex-row items-center">
            <Tag size={15} color="#A16207" />
            <Text className="text-brand-gray text-xs ml-0.5">Precio Venta:</Text>
            <Text className="text-amber-800 font-bold text-xs ml-1">
              {formatProductCurrency(Number(prod.sale_price || 0))}
            </Text>
          </View>

          <View className="flex-row items-center">
            <Boxes size={15} color="#111111" />
            <Text className="text-brand-gray text-xs ml-1.5">Stock:</Text>
            <Text className="text-brand-black font-bold text-xs ml-1">
              {Number(prod.quantity).toFixed(0)} unid.
            </Text>
          </View>
        </View>

        <ProductWarehouseChips
          productId={prod.product_id}
          warehouses={warehouseBreakdown[prod.product_id]}
        />
      </TouchableOpacity>
    );
  }

  return (
    <View className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm">
      <View className="flex-row items-center justify-between pb-3 border-b border-gray-100 flex-wrap gap-2">
        <View className="flex-row items-center flex-1 mr-2">
          <View className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 items-center justify-center mr-3">
            <Layers size={18} color="#A16207" />
          </View>
          <View className="flex-1">
            <Text className="text-brand-black font-black text-base" numberOfLines={1}>
              {group.baseName}
            </Text>
            <ProductBrandMotoBadges
              brand={group.brand}
              motorcycleReference={group.motorcycleReference}
            />
            <View className="flex-row items-center gap-2 mt-0.5">
              <Text className="text-amber-800 text-[11px] font-bold">
                {group.items.length}{" "}
                {group.items.length === 1 ? "variación" : "variaciones"}
              </Text>
              <Text className="text-brand-gray text-[11px]">
                • Stock total: {group.totalQuantity.toFixed(0)} unid.
              </Text>
            </View>
          </View>
        </View>

        {canCreateProduct && (
          <TouchableOpacity
            onPress={() =>
              router.push({
                pathname: "/products/new",
                params: {
                  name: group.baseName,
                  withVariants: "1",
                  ...(group.brand ? { brand: group.brand } : {}),
                  ...(group.motorcycleReference
                    ? { motorcycleReference: group.motorcycleReference }
                    : {}),
                },
              })
            }
            className="flex-row items-center px-3 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 cursor-pointer"
          >
            <Plus size={14} color="#111111" />
            <Text className="text-brand-black font-bold text-xs ml-1">
              Variación
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <View className="mt-2.5 gap-2">
        {group.items.map((variantItem) => (
          <TouchableOpacity
            key={`${variantItem.product_id}-${variantItem.warehouse_id || "all"}`}
            onPress={() => router.push(`/products/${variantItem.product_id}`)}
            className="flex-row items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-200/80 hover:border-brand-black transition-all cursor-pointer flex-wrap gap-2"
          >
            <View className="flex-row items-center min-w-[140px]">
              <View className="px-2.5 py-1 rounded-lg bg-brand-black">
                <Text className="text-brand-gold font-bold text-xs">
                  {variantItem.product_variant || "Estándar"}
                </Text>
              </View>
            </View>

            <View className="flex-row items-center gap-4 flex-wrap">
              <View className="flex-row items-center">
                <DollarSign size={14} color="#16A34A" />
                <Text className="text-brand-gray text-xs ml-0.5">Costo:</Text>
                <Text className="text-brand-black font-semibold text-xs ml-1">
                  {formatProductCurrency(Number(variantItem.average_cost))}
                </Text>
              </View>

              <View className="flex-row items-center">
                <Tag size={14} color="#A16207" />
                <Text className="text-brand-gray text-xs ml-0.5">Venta:</Text>
                <Text className="text-amber-800 font-bold text-xs ml-1">
                  {formatProductCurrency(Number(variantItem.sale_price || 0))}
                </Text>
              </View>

              <View className="flex-row items-center">
                <Boxes size={14} color="#111111" />
                <Text className="text-brand-black font-black text-xs ml-1">
                  {Number(variantItem.quantity).toFixed(0)} unid.
                </Text>
              </View>

              <ChevronRight size={16} color="#9CA3AF" />
            </View>

            <ProductWarehouseChips
              productId={variantItem.product_id}
              warehouses={warehouseBreakdown[variantItem.product_id]}
              fullWidth
            />
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

interface InactiveProductCardProps {
  item: InactiveProductItem;
  canRestore: boolean;
  onPressRestore: (item: InactiveProductItem) => void;
}

/**
 * Tarjeta para productos eliminados lógicamente dentro de la vista Papelera.
 */
export function InactiveProductCard({
  item,
  canRestore,
  onPressRestore,
}: InactiveProductCardProps) {
  return (
    <View className="bg-white p-4 rounded-2xl border border-red-200/80 mb-3 shadow-sm">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-row items-center flex-1">
          <View className="w-9 h-9 rounded-xl bg-red-50 items-center justify-center mr-3">
            <Trash2 size={18} color="#DC2626" />
          </View>
          <View className="flex-1">
            <View className="flex-row items-center flex-wrap gap-2">
              <Text className="text-brand-black font-bold text-base" numberOfLines={1}>
                {item.name}
              </Text>
              {item.variant ? (
                <View className="px-2 py-0.5 rounded-md bg-brand-black">
                  <Text className="text-brand-gold font-bold text-[10px]">
                    {item.variant}
                  </Text>
                </View>
              ) : null}
            </View>

            <ProductBrandMotoBadges
              brand={item.brand}
              motorcycleReference={item.motorcycle_reference}
            />
          </View>
        </View>

        {canRestore && (
          <TouchableOpacity
            onPress={() => onPressRestore(item)}
            className="bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 rounded-xl flex-row items-center cursor-pointer"
          >
            <RotateCcw size={14} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-1.5">Restaurar</Text>
          </TouchableOpacity>
        )}
      </View>

      <View className="flex-row items-center justify-between pt-3 border-t border-gray-100 mt-3 flex-wrap gap-2">
        <View className="flex-row items-center">
          <Tag size={14} color="#A16207" />
          <Text className="text-brand-gray text-xs ml-1">Precio Venta:</Text>
          <Text className="text-amber-800 font-bold text-xs ml-1">
            {formatProductCurrency(Number(item.sale_price || 0))}
          </Text>
        </View>
        <Text className="text-brand-gray text-[11px]">
          Eliminado: {formatColombiaDate(item.updated_at)}
        </Text>
      </View>
    </View>
  );
}
