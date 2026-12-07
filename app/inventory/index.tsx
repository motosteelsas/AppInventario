import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService, ProductInventoryItem } from "@/features/products/services/productService";
import { router, useFocusEffect } from "expo-router";
import {
  Boxes,
  Search,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  History,
  X,
} from "lucide-react-native";

export default function InventoryOverviewScreen() {
  const { role } = useAuth();
  const [items, setItems] = useState<ProductInventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const canRegister = role === "admin" || role === "warehouse";

  const fetchInventory = async (query = search) => {
    try {
      const data = await productService.getProductsWithInventory(query);
      setItems(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchInventory();
    }, [])
  );

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const renderItem = ({ item }: { item: ProductInventoryItem }) => (
    <TouchableOpacity
      onPress={() => router.push(`/products/${item.product_id}`)}
      className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm active:bg-gray-50"
    >
      <View className="flex-row items-center justify-between mb-1 gap-2">
        <View className="flex-row items-center flex-1 flex-wrap gap-2">
          <Text className="text-base font-bold text-brand-black" numberOfLines={1}>
            {item.product_name}
          </Text>
          {item.product_variant ? (
            <View className="px-2 py-0.5 rounded-md bg-brand-black">
              <Text className="text-brand-gold font-bold text-[11px]">
                {item.product_variant}
              </Text>
            </View>
          ) : null}
        </View>
        <Text className="text-sm font-black text-brand-black">
          {Number(item.quantity).toFixed(0)} und
        </Text>
      </View>

      <View className="flex-row items-center justify-between pt-2 border-t border-gray-100 mt-2">
        <Text className="text-brand-gray text-xs">
          Costo Prom: <Text className="font-semibold text-brand-black">{formatCurrency(Number(item.average_cost))}</Text>
        </Text>
        <Text className="text-brand-gray text-xs">
          Valor Total: <Text className="font-bold text-brand-black">{formatCurrency(Number(item.total_value))}</Text>
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8">
      {/* Botones de Acción Rápida si es Admin o Bodega */}
      {canRegister && (
        <View className="flex-row gap-2 mb-4">
          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=receipt")}
            className="flex-1 bg-emerald-700 py-3 rounded-xl flex-row items-center justify-center shadow-sm"
          >
            <ArrowDownLeft size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-1.5">Entrada</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=issue")}
            className="flex-1 bg-brand-gold py-3 rounded-xl flex-row items-center justify-center shadow-sm"
          >
            <ArrowUpRight size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-1.5">Salida</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => router.push("/inventory/movement-new?type=adjustment_in")}
            className="flex-1 bg-brand-black py-3 rounded-xl flex-row items-center justify-center shadow-sm"
          >
            <ArrowLeftRight size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-1.5">Ajuste</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Buscador */}
      <View className="flex-row items-center border border-brand-border bg-white rounded-xl px-3 py-2.5 mb-3 shadow-sm">
        <Search size={18} color="#6B7280" />
        <TextInput
          value={search}
          onChangeText={(txt) => {
            setSearch(txt);
            fetchInventory(txt);
          }}
          placeholder="Buscar producto por nombre..."
          placeholderTextColor="#9CA3AF"
          className="flex-1 ml-2 text-brand-black text-sm"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => { setSearch(""); fetchInventory(""); }}>
            <X size={16} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Acceso a Historial General */}
      <TouchableOpacity
        onPress={() => router.push("/movements")}
        className="flex-row items-center justify-between p-3 bg-gray-100 rounded-xl mb-4"
      >
        <View className="flex-row items-center">
          <History size={16} color="#121212" />
          <Text className="text-brand-black font-bold text-xs ml-2">
            Ver Historial Completo de Movimientos
          </Text>
        </View>
        <Text className="text-yellow-700 font-bold text-xs">Consultar ›</Text>
      </TouchableOpacity>

      {/* Lista */}
      {isLoading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#A16207" />
          <Text className="text-brand-gray text-xs mt-3">Cargando existencias...</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.product_id}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={() => {
                setIsRefreshing(true);
                fetchInventory();
              }}
              colors={["#DC2626"]}
            />
          }
        />
      )}
    </View>
      </View>
  );
}