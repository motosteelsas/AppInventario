import React, { useState, useCallback, useMemo } from "react";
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
  Package,
  Search,
  Plus,
  ChevronRight,
  Boxes,
  DollarSign,
  AlertCircle,
  X,
  Tag,
  Layers,
} from "lucide-react-native";

interface GroupedProduct {
  key: string;
  baseName: string;
  items: ProductInventoryItem[];
  totalQuantity: number;
  hasVariants: boolean;
}

export default function ProductsListScreen() {
  const { role } = useAuth();
  const [products, setProducts] = useState<ProductInventoryItem[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canCreateProduct = role === "admin" || role === "warehouse";

  const fetchProducts = async (searchTerm = search) => {
    try {
      setError(null);
      const data = await productService.getProductsWithInventory(searchTerm);
      setProducts(data);
    } catch (err: any) {
      setError(err?.message || "Error al cargar la lista de productos.");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProducts();
    }, [])
  );

  const handleSearchChange = (text: string) => {
    setSearch(text);
    fetchProducts(text);
  };

  const handleClearSearch = () => {
    setSearch("");
    fetchProducts("");
  };

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  // Agrupar productos que comparten el mismo nombre base y tienen variaciones
  const groupedProducts = useMemo<GroupedProduct[]>(() => {
    const map = new Map<string, GroupedProduct>();

    for (const item of products) {
      const normalized = item.product_name.trim().toLowerCase();
      const existing = map.get(normalized);
      if (existing) {
        existing.items.push(item);
        existing.totalQuantity += Number(item.quantity || 0);
        existing.hasVariants = true;
      } else {
        map.set(normalized, {
          key: normalized + "-" + item.product_id,
          baseName: item.product_name,
          items: [item],
          totalQuantity: Number(item.quantity || 0),
          hasVariants: Boolean(item.product_variant),
        });
      }
    }

    return Array.from(map.values());
  }, [products]);

  const renderGroupCard = ({ item: group }: { item: GroupedProduct }) => {
    // Producto simple (sin variaciones)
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
              </View>
            </View>
            <ChevronRight size={18} color="#9CA3AF" />
          </View>

          <View className="flex-row items-center justify-between pt-3 border-t border-gray-100 mt-1 flex-wrap gap-2">
            <View className="flex-row items-center">
              <DollarSign size={15} color="#16A34A" />
              <Text className="text-brand-gray text-xs ml-0.5">Costo Unit.:</Text>
              <Text className="text-brand-black font-semibold text-xs ml-1">
                {formatCurrency(Number(prod.average_cost))}
              </Text>
            </View>

            <View className="flex-row items-center">
              <Tag size={15} color="#A16207" />
              <Text className="text-brand-gray text-xs ml-0.5">Precio Venta:</Text>
              <Text className="text-amber-800 font-bold text-xs ml-1">
                {formatCurrency(Number(prod.sale_price || 0))}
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
        </TouchableOpacity>
      );
    }

    // Producto agrupado con variaciones
    return (
      <View className="bg-white p-4 rounded-2xl border border-brand-border mb-3 shadow-sm">
        {/* Encabezado del grupo */}
        <View className="flex-row items-center justify-between pb-3 border-b border-gray-100 flex-wrap gap-2">
          <View className="flex-row items-center flex-1 mr-2">
            <View className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 items-center justify-center mr-3">
              <Layers size={18} color="#A16207" />
            </View>
            <View className="flex-1">
              <Text className="text-brand-black font-black text-base" numberOfLines={1}>
                {group.baseName}
              </Text>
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
                  params: { name: group.baseName, withVariants: "1" },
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

        {/* Filas individuales de cada variación */}
        <View className="mt-2.5 gap-2">
          {group.items.map((variantItem) => (
            <TouchableOpacity
              key={variantItem.product_id}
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
                    {formatCurrency(Number(variantItem.average_cost))}
                  </Text>
                </View>

                <View className="flex-row items-center">
                  <Tag size={14} color="#A16207" />
                  <Text className="text-brand-gray text-xs ml-0.5">Venta:</Text>
                  <Text className="text-amber-800 font-bold text-xs ml-1">
                    {formatCurrency(Number(variantItem.sale_price || 0))}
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
            </TouchableOpacity>
          ))}
        </View>
      </View>
    );
  };

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto p-4 md:p-8">
        {/* Barra de Búsqueda y Botón Crear */}
        <View className="flex-row items-center mb-4 gap-2">
          <View className="flex-1 flex-row items-center border border-brand-border bg-white rounded-xl px-3 py-2.5 shadow-sm">
            <Search size={18} color="#6B7280" />
            <TextInput
              value={search}
              onChangeText={handleSearchChange}
              placeholder="Buscar producto o variación (ej: Bomba, Cromada, Negro-Azul)..."
              placeholderTextColor="#9CA3AF"
              className="flex-1 ml-2 text-brand-black text-sm"
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={handleClearSearch}>
                <X size={16} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>

          {canCreateProduct && (
            <TouchableOpacity
              onPress={() => router.push("/products/new")}
              className="bg-brand-gold hover:bg-brand-goldHover px-4 py-3 rounded-xl flex-row items-center justify-center shadow-sm cursor-pointer"
            >
              <Plus size={18} color="#111111" />
              <Text className="text-brand-black font-black text-xs ml-1.5 hidden sm:flex">
                Nuevo Producto
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Mensaje de Error */}
        {error && (
          <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
            <AlertCircle size={18} color="#DC2626" />
            <Text className="text-red-700 text-xs ml-2 flex-1">{error}</Text>
          </View>
        )}

        {/* Lista de Productos */}
        {isLoading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#EAD32D" />
            <Text className="text-brand-gray text-xs mt-3">Cargando productos...</Text>
          </View>
        ) : (
          <FlatList
            data={groupedProducts}
            keyExtractor={(item) => item.key}
            renderItem={renderGroupCard}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={isRefreshing}
                onRefresh={() => {
                  setIsRefreshing(true);
                  fetchProducts();
                }}
                colors={["#EAD32D"]}
              />
            }
            ListEmptyComponent={
              <View className="items-center justify-center py-12 px-4 bg-white rounded-2xl border border-brand-border">
                <Package size={40} color="#9CA3AF" />
                <Text className="text-brand-black font-bold text-base mt-3 text-center">
                  No se encontraron productos
                </Text>
                <Text className="text-brand-gray text-xs text-center mt-1">
                  {search
                    ? "No hay productos ni variaciones que coincidan con la búsqueda."
                    : "No hay productos registrados en el inventario."}
                </Text>
                {canCreateProduct && !search && (
                  <TouchableOpacity
                    onPress={() => router.push("/products/new")}
                    className="bg-brand-gold px-4 py-2.5 rounded-xl mt-4 flex-row items-center cursor-pointer"
                  >
                    <Plus size={16} color="#111111" />
                    <Text className="text-brand-black font-black text-xs ml-1.5">
                      Crear Primer Producto
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            }
          />
        )}
      </View>
    </View>
  );
}
