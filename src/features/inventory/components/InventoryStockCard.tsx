import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import { ProductInventoryItem } from "@/features/products/services/productService";
import { formatCopCurrency } from "@/utils/currencyFormat";

interface InventoryStockCardProps {
  item: ProductInventoryItem;
}

/** Card row displaying stock quantity, average cost, sale price, total value, and warehouse. */
export function InventoryStockCard({ item }: InventoryStockCardProps) {
  return (
    <TouchableOpacity
      onPress={() => router.push(`/products/${item.product_id}`)}
      className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50"
    >
      <View className="flex-row items-center justify-between mb-1 gap-2">
        <View className="flex-row items-center flex-1 flex-wrap gap-2">
          <Text
            className="text-base font-bold text-brand-black"
            numberOfLines={1}
          >
            {item.product_name}
          </Text>
          {item.product_variant ? (
            <View className="px-2 py-0.5 rounded-md bg-brand-black">
              <Text className="text-brand-gold font-bold text-[11px]">
                {item.product_variant}
              </Text>
            </View>
          ) : null}
          {item.product_brand ? (
            <View className="px-2 py-0.5 rounded-md bg-gray-100">
              <Text className="text-brand-black font-semibold text-[10px]">
                {item.product_brand}
              </Text>
            </View>
          ) : null}
          {item.motorcycle_reference ? (
            <View className="px-2 py-0.5 rounded-md bg-amber-50">
              <Text className="text-amber-900 font-semibold text-[10px]">
                {item.motorcycle_reference}
              </Text>
            </View>
          ) : null}
        </View>
        <Text className="text-sm font-black text-brand-black">
          {Number(item.quantity).toFixed(0)} und
        </Text>
      </View>

      <View className="flex-row items-center justify-between pt-2 border-t border-gray-100 mt-2 flex-wrap gap-2">
        <Text className="text-brand-gray text-xs">
          Costo Prom:{" "}
          <Text className="font-semibold text-brand-black">
            {formatCopCurrency(Number(item.average_cost))}
          </Text>
        </Text>
        <Text className="text-brand-gray text-xs">
          Venta:{" "}
          <Text className="font-semibold text-amber-800">
            {formatCopCurrency(Number(item.sale_price || 0))}
          </Text>
        </Text>
        <Text className="text-brand-gray text-xs">
          Valor Total:{" "}
          <Text className="font-bold text-brand-black">
            {formatCopCurrency(Number(item.total_value))}
          </Text>
        </Text>
      </View>

      {item.warehouse_name ? (
        <View className="flex-row items-center mt-2">
          <View className="px-2 py-0.5 rounded-md bg-blue-50 border border-blue-200">
            <Text className="text-[11px] font-bold text-blue-800">
              Bodega: {item.warehouse_name}
            </Text>
          </View>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}
