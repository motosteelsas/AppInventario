import React, { useMemo, useState } from "react";
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Plus, Search, X } from "lucide-react-native";
import { ProductInventoryItem } from "@/features/products/services/productService";

interface CatalogPickerProps {
  catalog: ProductInventoryItem[];
  onSelect: (product: ProductInventoryItem) => void;
  showStockMeta?: boolean;
  onSearchChange?: (query: string) => void;
  isSearching?: boolean;
}

const MAX_VISIBLE_RESULTS = 40;

/**
 * Selector rápido de productos del catálogo con buscador por nombre o variación.
 * Limita el renderizado inicial a MAX_VISIBLE_RESULTS para mantener fluida la interfaz.
 */
export function CatalogPicker({
  catalog,
  onSelect,
  showStockMeta = false,
  onSearchChange,
  isSearching = false,
}: CatalogPickerProps) {
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return catalog;
    return catalog.filter(
      (prod) =>
        prod.product_name.toLowerCase().includes(term) ||
        (prod.product_variant || "").toLowerCase().includes(term) ||
        (prod.product_brand || "").toLowerCase().includes(term) ||
        (prod.motorcycle_reference || "").toLowerCase().includes(term)
    );
  }, [catalog, query]);

  const visibleItems =
    showAll || filtered.length <= MAX_VISIBLE_RESULTS
      ? filtered
      : filtered.slice(0, MAX_VISIBLE_RESULTS);

  return (
    <View className="p-3 bg-gray-50 border border-brand-border rounded-xl mb-4">
      <Text className="text-xs font-bold text-brand-black mb-2 uppercase">
        Seleccione un producto del catálogo:
      </Text>

      <View className="flex-row items-center border border-brand-border bg-white rounded-lg px-2.5 py-2 mb-2.5">
        <Search size={15} color="#6B7280" />
        <TextInput
          value={query}
          onChangeText={(txt) => {
            setQuery(txt);
            setShowAll(false);
            onSearchChange?.(txt);
          }}
          placeholder="Buscar producto o variación..."
          placeholderTextColor="#9CA3AF"
          className="flex-1 ml-2 text-brand-black text-xs"
        />
        {isSearching ? (
          <ActivityIndicator size="small" color="#6B7280" className="mr-1.5" />
        ) : null}
        {query.length > 0 ? (
          <TouchableOpacity
            onPress={() => {
              setQuery("");
              setShowAll(false);
              onSearchChange?.("");
            }}
            accessibilityLabel="Limpiar búsqueda"
          >
            <X size={14} color="#9CA3AF" />
          </TouchableOpacity>
        ) : null}
      </View>

      {filtered.length === 0 ? (
        <Text className="text-brand-gray text-xs text-center py-4">
          No se encontraron productos con "{query}".
        </Text>
      ) : (
        <>
          {visibleItems.map((prod) => (
            <TouchableOpacity
              key={`${prod.product_id}-${prod.warehouse_id || "default"}`}
              onPress={() => onSelect(prod)}
              className="py-2.5 px-3 bg-white rounded-lg border border-gray-200 mb-1.5 flex-row items-center justify-between"
            >
              <View className="flex-1 mr-2">
                <View className="flex-row items-center flex-wrap gap-1.5">
                  <Text className="text-brand-black font-semibold text-xs">
                    {prod.product_name}
                  </Text>
                  {prod.product_variant ? (
                    <View className="px-1.5 py-0.5 rounded bg-brand-black">
                      <Text className="text-brand-gold font-bold text-[10px]">
                        {prod.product_variant}
                      </Text>
                    </View>
                  ) : null}
                  {(prod.product_brand || prod.motorcycle_reference) ? (
                    <View className="px-1.5 py-0.5 rounded bg-gray-100">
                      <Text className="text-brand-black font-semibold text-[10px]">
                        {[prod.product_brand, prod.motorcycle_reference].filter(Boolean).join(" • ")}
                      </Text>
                    </View>
                  ) : null}
                </View>
                {showStockMeta ? (
                  <Text className="text-brand-gray text-[10px] mt-0.5">
                    Stock: {Number(prod.quantity).toFixed(0)} | Costo Prom: $
                    {Number(prod.average_cost).toLocaleString()}
                    {prod.warehouse_name ? ` • ${prod.warehouse_name}` : ""}
                  </Text>
                ) : null}
              </View>
              <Plus size={16} color="#A16207" />
            </TouchableOpacity>
          ))}
          {filtered.length > MAX_VISIBLE_RESULTS && !showAll && (
            <TouchableOpacity
              onPress={() => setShowAll(true)}
              className="mt-1 py-2 px-3 rounded-lg bg-white border border-brand-border items-center"
            >
              <Text className="text-xs font-bold text-brand-black">
                Mostrando {MAX_VISIBLE_RESULTS} de {filtered.length} — Ver todos
              </Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}
