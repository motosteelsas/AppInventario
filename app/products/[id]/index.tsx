import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService, ProductDetail, ProductInventoryItem } from "@/features/products/services/productService";
import {
  Package,
  ArrowLeft,
  Edit3,
  Trash2,
  Calendar,
  AlertTriangle,
  Boxes,
  DollarSign,
  History,
  Tag,
  Plus,
} from "lucide-react-native";
import { formatColombiaDate } from "@/utils/dateFormat";

export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [movements, setMovements] = useState<any[]>([]);
  const [inventoryInfo, setInventoryInfo] = useState<{ quantity: number; average_cost: number } | null>(null);
  const [warehouseStocks, setWarehouseStocks] = useState<ProductInventoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const canEdit = role === "admin";
  const canDelete = role === "admin" || role === "warehouse";

  const loadProductData = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const [prod, movs, invList] = await Promise.all([
        productService.getProductById(id),
        productService.getProductMovements(id),
        productService.getProductsWithInventory(),
      ]);
      setProduct(prod);
      setMovements(movs);

      const matchingInv = invList.filter((i) => i.product_id === id);
      if (matchingInv.length > 0) {
        const totalQty = matchingInv.reduce((s, r) => s + Number(r.quantity || 0), 0);
        const totalVal = matchingInv.reduce(
          (s, r) => s + Number(r.quantity || 0) * Number(r.average_cost || 0),
          0
        );
        const avgCost =
          totalQty > 0
            ? totalVal / totalQty
            : Number(matchingInv[0].average_cost || 0);
        setInventoryInfo({
          quantity: totalQty,
          average_cost: avgCost,
        });
        setWarehouseStocks(matchingInv.filter((w) => Boolean(w.warehouse_id)));
      }
    } catch (err: any) {
      setErrorMessage(err?.message || "Error al cargar los datos del producto.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadProductData();
  }, [id]);

  const executeDelete = async () => {
    try {
      setIsDeleting(true);
      setErrorMessage(null);
      await productService.deleteProduct(id);
      router.replace("/products");
    } catch (err: any) {
      setErrorMessage(err?.message || "Error al eliminar el producto.");
      setIsDeleting(false);
      setConfirmingDelete(false);
    }
  };

  const handleDelete = () => {
    setConfirmingDelete(true);
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const getMovementTypeMeta = (type: string) => {
    switch (type) {
      case "receipt":
        return { label: "Entrada", bg: "bg-emerald-50", text: "text-emerald-700" };
      case "issue":
        return { label: "Salida", bg: "bg-red-50", text: "text-red-700" };
      case "adjustment_in":
        return { label: "Ajuste (+)", bg: "bg-blue-50", text: "text-blue-700" };
      case "adjustment_out":
        return { label: "Ajuste (-)", bg: "bg-amber-50", text: "text-amber-800" };
      default:
        return { label: type, bg: "bg-gray-100", text: "text-brand-black" };
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#DC2626" />
        <Text className="text-brand-gray text-xs mt-3">Cargando producto...</Text>
      </View>
    );
  }

  if (!product) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <AlertTriangle size={36} color="#DC2626" />
        <Text className="text-brand-black font-bold text-base mt-2">
          Producto no encontrado
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-4 bg-brand-black px-4 py-2.5 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Volver al catálogo</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-5xl mx-auto p-4 md:p-8">
      {/* Botón Volver */}
      <TouchableOpacity
        onPress={() => router.back()}
        className="flex-row items-center mb-4 self-start"
      >
        <ArrowLeft size={20} color="#121212" />
        <Text className="text-brand-black font-semibold text-sm ml-2">
          Volver al Catálogo
        </Text>
      </TouchableOpacity>

      {errorMessage && (
        <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
          <AlertTriangle size={18} color="#DC2626" />
          <Text className="text-red-700 text-xs ml-2 flex-1">{errorMessage}</Text>
        </View>
      )}

      {/* Tarjeta Principal de Información */}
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
            {(product.brand || product.motorcycle_reference) ? (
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
          <View className="px-2.5 py-1 rounded-lg bg-green-100">
            <Text className="text-green-800 font-bold text-[10px] uppercase">
              {product.is_active ? "Activo" : "Inactivo"}
            </Text>
          </View>
        </View>

        {/* Indicadores de Costo, Precio de Venta y Existencias */}
        <View className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-5 pt-4 border-t border-brand-border">
          <View className="bg-gray-50 p-3.5 rounded-xl border border-gray-100">
            <View className="flex-row items-center mb-1">
              <DollarSign size={16} color="#16A34A" />
              <Text className="text-brand-gray text-xs ml-1.5 font-medium">Valor Costo</Text>
            </View>
            <Text className="text-lg font-black text-brand-black">
              {inventoryInfo ? formatCurrency(inventoryInfo.average_cost) : "$ 0"}
            </Text>
          </View>

          <View className="bg-amber-50/70 p-3.5 rounded-xl border border-amber-200/70">
            <View className="flex-row items-center mb-1">
              <Tag size={16} color="#A16207" />
              <Text className="text-amber-900 text-xs ml-1.5 font-medium">Precio Venta</Text>
            </View>
            <Text className="text-lg font-black text-amber-900">
              {formatCurrency(Number(product.sale_price || 0))}
            </Text>
          </View>

          <View className="bg-gray-50 p-3.5 rounded-xl border border-gray-100">
            <View className="flex-row items-center mb-1">
              <Boxes size={16} color="#111111" />
              <Text className="text-brand-gray text-xs ml-1.5 font-medium">Existencias</Text>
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
                      Costo Prom: {formatCurrency(Number(wh.average_cost || 0))} • Valor:{" "}
                      {formatCurrency(Number(wh.quantity || 0) * Number(wh.average_cost || 0))}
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

      {/* Acciones de Variación, Edición y Eliminación */}
      <View className="flex-row items-center flex-wrap gap-3 mb-6">
        {canDelete && (
          <TouchableOpacity
            onPress={() =>
              router.push({
                pathname: "/products/new",
                params: { name: product.name, withVariants: "1" },
              })
            }
            className="flex-1 min-w-[140px] bg-brand-gold py-3 rounded-xl flex-row items-center justify-center shadow-sm cursor-pointer"
          >
            <Plus size={16} color="#111111" />
            <Text className="text-brand-black font-black text-xs ml-1.5">
              Agregar Variación
            </Text>
          </TouchableOpacity>
        )}

        {canEdit && (
          <TouchableOpacity
            onPress={() => router.push(`/products/${product.id}/edit`)}
            className="flex-1 min-w-[140px] bg-brand-black py-3 rounded-xl flex-row items-center justify-center shadow-sm cursor-pointer"
          >
            <Edit3 size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-2">
              Editar Producto
            </Text>
          </TouchableOpacity>
        )}

        {canDelete && (
          <TouchableOpacity
            onPress={handleDelete}
            disabled={isDeleting}
            className="flex-1 min-w-[140px] bg-red-50 border border-red-200 py-3 rounded-xl flex-row items-center justify-center cursor-pointer"
          >
            {isDeleting ? (
              <ActivityIndicator color="#DC2626" size="small" />
            ) : (
              <>
                <Trash2 size={16} color="#DC2626" />
                <Text className="text-red-600 font-bold text-xs ml-2">
                  Eliminar Lógicamente
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {/* Confirmación de Eliminación Lógica (compatible con Web y Móvil) */}
      {confirmingDelete && (
        <View className="bg-red-50 border border-red-200 p-4 rounded-2xl mb-6">
          <View className="flex-row items-start mb-3">
            <AlertTriangle size={18} color="#DC2626" />
            <View className="flex-1 ml-2.5">
              <Text className="text-red-900 font-black text-sm">
                Confirmar Eliminación Lógica
              </Text>
              <Text className="text-red-800 text-xs mt-1">
                ¿Seguro que desea eliminar "{product.name}
                {product.variant ? ` (${product.variant})` : ""}"? Dejará de
                aparecer en el catálogo pero conservará su historial intacto.
              </Text>
            </View>
          </View>
          <View className="flex-row gap-2 justify-end">
            <TouchableOpacity
              onPress={() => setConfirmingDelete(false)}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl bg-white border border-gray-200 cursor-pointer"
            >
              <Text className="text-brand-black font-semibold text-xs">
                Cancelar
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={executeDelete}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl bg-red-600 cursor-pointer"
            >
              <Text className="text-white font-bold text-xs">
                {isDeleting ? "Eliminando..." : "Sí, Eliminar"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Historial de Movimientos de este producto */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-8">
        <View className="flex-row items-center mb-4">
          <History size={18} color="#121212" />
          <Text className="text-base font-bold text-brand-black ml-2">
            Movimientos Históricos ({movements.length})
          </Text>
        </View>

        {movements.length === 0 ? (
          <Text className="text-brand-gray text-xs text-center py-4">
            Este producto aún no cuenta con movimientos registrados.
          </Text>
        ) : (
          movements.map((mov) => {
            const typeMeta = getMovementTypeMeta(mov.movement_type);
            return (
              <View
                key={mov.movement_id}
                className="py-3 border-b border-gray-100 last:border-b-0"
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-brand-black font-bold text-xs">
                      #{mov.movement_number}
                    </Text>
                    <View className={`px-2 py-0.5 rounded-md ${typeMeta.bg}`}>
                      <Text className={`font-bold text-[11px] uppercase ${typeMeta.text}`}>
                        {typeMeta.label}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-brand-gray text-[11px]">
                    {formatColombiaDate(mov.created_at)}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between mt-1.5">
                  <Text className="text-brand-gray text-xs">
                    Cant: <Text className="font-bold text-brand-black">{Math.round(Number(mov.quantity)).toLocaleString("es-CO")}</Text> | Unit: {formatCurrency(mov.unit_cost)}
                  </Text>
                  <Text className="text-brand-black font-bold text-xs">
                    Total: {formatCurrency(mov.total_cost)}
                  </Text>
                </View>
                {mov.notes ? (
                  <Text className="text-brand-gray text-[11px] italic mt-0.5">
                    Justificación: {mov.notes}
                  </Text>
                ) : null}
              </View>
            );
          })
        )}
      </View>
      </View>
    </ScrollView>
  );
}
