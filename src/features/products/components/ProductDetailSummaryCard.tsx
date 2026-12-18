import React from "react";
import { Text, View } from "react-native";
import { Boxes, Calendar, DollarSign, Tag } from "lucide-react-native";
import {
  ProductDetail,
  ProductInventoryItem,
} from "@/features/products/services/productService";
import { ProductInventoryTotals } from "@/features/products/hooks/useProductDetail";
import { formatColombiaDate } from "@/utils/dateFormat";
import { formatCopCurrency } from "@/utils/currencyFormat";

interface ProductDetailSummaryCardProps {
  product: ProductDetail;
  inventoryInfo: ProductInventoryTotals | null;
  warehouseStocks: ProductInventoryItem[];
}

/** Main summary card showing product metadata, cost/price/stock KPIs, and warehouse breakdown. */
export function ProductDetailSummaryCard({
  product,
  inventoryInfo,
  warehouseStocks,
}: ProductDetailSummaryCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <View className="flex-row items-start justify-between">
        <View className="flex-1 mr-3">
          <View className="flex-row items-center flex-wrap gap-2">
            <Text className="text-2xl font-black text-brand-black">
              {product.name}
            </Text>
            {product.variant ? (
              <View className="px-2.5 py-1 rounded-lg bg-brand-black">
                <Text className="text-brand-gold font-bold text-xs">
                  {product.variant}
                </Text>
              </View>
            ) : null}
          </View>
          {product.brand || product.motorcycle_reference ? (
            <View className="flex-row items-center flex-wrap gap-2 mt-2">
              {product.brand ? (
                <View className="px-2.5 py-1 rounded-lg bg-gray-100 border border-gray-200">
                  <Text className="text-brand-black font-bold text-xs">
                    Marca: {product.brand}
                  </Text>
                </View>
              ) : null}
              {product.motorcycle_reference ? (
                <View className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200">
                  <Text className="text-amber-900 font-bold text-xs">
                    Moto: {product.motorcycle_reference}
                  </Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>
        <View
          className={`px-2.5 py-1 rounded-lg ${
            product.is_active ? "bg-green-100" : "bg-red-100"
          }`}
        >
          <Text
            className={`font-bold text-[10px] uppercase ${
              product.is_active ? "text-green-800" : "text-red-800"
            }`}
          >
            {product.is_active ? "Activo" : "Inactivo (Papelera)"}
          </Text>
        </View>
      </View>

      {/* Indicadores de Costo, Precio de Venta y Existencias */}
      <View className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-brand-border">
        <View className="bg-gray-50 p-3.5 rounded-xl border border-gray-100">
          <View className="flex-row items-center mb-1">
            <DollarSign size={16} color="#16A34A" />
            <Text className="text-brand-gray text-xs ml-1.5 font-medium">
              Valor Costo
            </Text>
          </View>
          <Text className="text-lg font-black text-brand-black">
            {inventoryInfo
              ? formatCopCurrency(inventoryInfo.average_cost)
              : "$ 0"}
          </Text>
        </View>

        <View className="bg-amber-50/70 p-3.5 rounded-xl border border-amber-200/70">
          <View className="flex-row items-center mb-1">
            <Tag size={16} color="#A16207" />
            <Text className="text-amber-900 text-xs ml-1.5 font-medium">
              Precio Venta
            </Text>
          </View>
          <Text className="text-lg font-black text-amber-900">
            {formatCopCurrency(Number(product.sale_price || 0))}
          </Text>
        </View>

        <View className="bg-gray-50 p-3.5 rounded-xl border border-gray-100">
          <View className="flex-row items-center mb-1">
            <Boxes size={16} color="#111111" />
            <Text className="text-brand-gray text-xs ml-1.5 font-medium">
              Existencias
            </Text>
          </View>
          <Text className="text-lg font-black text-brand-black">
            {inventoryInfo ? inventoryInfo.quantity.toFixed(0) : "0"} unid.
          </Text>
        </View>
      </View>

      {warehouseStocks.length > 0 && (
        <View className="mt-4 pt-3 border-t border-gray-100">
          <Text className="text-[11px] font-bold text-brand-gray uppercase tracking-wider mb-2">
            Existencias por Bodega
          </Text>
          <View className="gap-2">
            {warehouseStocks.map((wh) => (
              <View
                key={`${wh.product_id}-${wh.warehouse_id}`}
                className="flex-row items-center justify-between bg-blue-50/70 border border-blue-200 px-3 py-2 rounded-xl"
              >
                <View className="flex-1 mr-2">
                  <Text className="text-blue-950 font-bold text-xs">
                    {wh.warehouse_name}
                  </Text>
                  <Text className="text-blue-800 text-[11px]">
                    Costo Prom:{" "}
                    {formatCopCurrency(Number(wh.average_cost || 0))} • Valor:{" "}
                    {formatCopCurrency(
                      Number(wh.quantity || 0) * Number(wh.average_cost || 0)
                    )}
                  </Text>
                </View>
                <Text className="text-blue-950 font-black text-sm">
                  {Math.round(Number(wh.quantity || 0))} unid.
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Fechas de Registro */}
      <View className="mt-4 pt-3 border-t border-gray-100 flex-row items-center justify-between">
        <View className="flex-row items-center">
          <Calendar size={14} color="#9CA3AF" />
          <Text className="text-brand-gray text-[11px] ml-1.5">
            Registrado: {formatColombiaDate(product.created_at)}
          </Text>
        </View>
      </View>
    </View>
  );
}
