import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { Boxes, Plus, Trash2 } from "lucide-react-native";
import { ProductInventoryItem } from "@/features/products/services/productService";
import { CatalogPicker } from "@/components/CatalogPicker";
import { SelectedReturnItem } from "@/features/returns/hooks/useNewReturnForm";

interface ReturnItemsSectionProps {
  catalog: ProductInventoryItem[];
  selectedItems: SelectedReturnItem[];
  activePicker: boolean;
  isSearchingCatalog?: boolean;
  onCatalogSearchChange?: (term: string) => void;
  onTogglePicker: () => void;
  onAddItem: (product: ProductInventoryItem) => void;
  onUpdateQty: (productId: string, qty: string) => void;
  onRemoveItem: (productId: string) => void;
}

/** Returned items selector and quantity list for creating a return. */
export function ReturnItemsSection({
  catalog,
  selectedItems,
  activePicker,
  isSearchingCatalog,
  onCatalogSearchChange,
  onTogglePicker,
  onAddItem,
  onUpdateQty,
  onRemoveItem,
}: ReturnItemsSectionProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-base font-black text-brand-black">
          Productos Devueltos ({selectedItems.length})
        </Text>
        <TouchableOpacity
          onPress={onTogglePicker}
          className="bg-brand-black px-3 py-1.5 rounded-xl flex-row items-center"
        >
          <Plus size={14} color="#FFFFFF" />
          <Text className="text-white font-bold text-xs ml-1">
            Agregar Producto
          </Text>
        </TouchableOpacity>
      </View>

      {activePicker ? (
        <CatalogPicker
          catalog={catalog}
          onSelect={onAddItem}
          onSearchChange={onCatalogSearchChange}
          isSearching={isSearchingCatalog}
        />
      ) : null}

      {selectedItems.length === 0 ? (
        <View className="py-8 items-center justify-center">
          <Boxes size={32} color="#9CA3AF" />
          <Text className="text-brand-gray text-xs mt-2 text-center">
            Presione "Agregar Producto" para incluir los artículos devueltos.
          </Text>
        </View>
      ) : (
        selectedItems.map((it) => (
          <View
            key={it.product_id}
            className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 mb-3"
          >
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-brand-black font-bold text-sm flex-1 mr-2">
                {it.product_name}
              </Text>
              <TouchableOpacity onPress={() => onRemoveItem(it.product_id)}>
                <Trash2 size={16} color="#DC2626" />
              </TouchableOpacity>
            </View>

            <View>
              <Text className="text-[10px] font-bold text-brand-gray uppercase mb-1">
                Cantidad Devuelta *
              </Text>
              <TextInput
                value={it.quantity}
                onChangeText={(txt) => onUpdateQty(it.product_id, txt)}
                placeholder="1"
                keyboardType="numeric"
                className="border border-brand-border rounded-lg px-3 py-2 bg-white text-brand-black text-xs font-bold"
              />
            </View>
          </View>
        ))
      )}
    </View>
  );
}
