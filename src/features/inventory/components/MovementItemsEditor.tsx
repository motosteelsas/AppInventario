import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { Boxes, Plus, Trash2 } from "lucide-react-native";
import { CatalogPicker } from "@/components/CatalogPicker";
import { ProductInventoryItem } from "@/features/products/services/productService";
import {
  ExtendedMovementMode,
  SelectedProductItem,
} from "@/features/inventory/hooks/useNewMovementForm";

interface MovementItemsEditorProps {
  movementType: ExtendedMovementMode;
  selectedItems: SelectedProductItem[];
  warehouseCatalog: ProductInventoryItem[];
  activePicker: boolean;
  isSearchingCatalog?: boolean;
  onCatalogSearchChange?: (term: string) => void;
  onTogglePicker: () => void;
  onAddItem: (product: ProductInventoryItem) => void;
  onRemoveItem: (productId: string) => void;
  onUpdateItem: (
    productId: string,
    field: "quantity" | "unit_cost",
    value: string
  ) => void;
}

/**
 * Editor de artículos incluidos en un movimiento con selector de catálogo e inputs por ítem.
 */
export function MovementItemsEditor({
  movementType,
  selectedItems,
  warehouseCatalog,
  activePicker,
  isSearchingCatalog,
  onCatalogSearchChange,
  onTogglePicker,
  onAddItem,
  onRemoveItem,
  onUpdateItem,
}: MovementItemsEditorProps) {
  const showUnitCost =
    movementType === "receipt" || movementType === "adjustment_in";

  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-base font-black text-brand-black">
          Productos Incluidos ({selectedItems.length})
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

      {activePicker && (
        <CatalogPicker
          catalog={warehouseCatalog}
          onSelect={onAddItem}
          showStockMeta
          onSearchChange={onCatalogSearchChange}
          isSearching={isSearchingCatalog}
        />
      )}

      {selectedItems.length === 0 ? (
        <View className="py-8 items-center justify-center">
          <Boxes size={32} color="#9CA3AF" />
          <Text className="text-brand-gray text-xs mt-2 text-center">
            Presione "Agregar Producto" para incluir artículos en este movimiento.
          </Text>
        </View>
      ) : (
        selectedItems.map((item) => (
          <View
            key={item.product_id}
            className="p-3.5 bg-gray-50 rounded-xl border border-gray-200 mb-3"
          >
            <View className="flex-row items-center justify-between mb-2">
              <Text className="text-brand-black font-bold text-sm flex-1 mr-2">
                {item.product_name}
              </Text>
              <TouchableOpacity onPress={() => onRemoveItem(item.product_id)}>
                <Trash2 size={16} color="#DC2626" />
              </TouchableOpacity>
            </View>

            <View className="flex-row items-center gap-2 mb-2">
              <Text className="text-[11px] text-brand-gray">
                Disponibles:{" "}
                <Text className="font-bold text-brand-black">
                  {item.current_stock}
                </Text>
              </Text>
              <Text className="text-[11px] text-brand-gray">|</Text>
              <Text className="text-[11px] text-brand-gray">
                Costo Actual:{" "}
                <Text className="font-bold text-brand-black">
                  ${item.current_cost.toLocaleString()}
                </Text>
              </Text>
            </View>

            <View className="flex-row gap-3">
              <View className="flex-1">
                <Text className="text-[10px] font-bold text-brand-black uppercase mb-1">
                  Cantidad *
                </Text>
                <TextInput
                  value={item.quantity}
                  onChangeText={(val) =>
                    onUpdateItem(item.product_id, "quantity", val)
                  }
                  placeholder="0.00"
                  keyboardType="numeric"
                  className="border border-brand-border rounded-lg px-3 py-2 bg-white text-brand-black text-xs"
                />
              </View>

              {showUnitCost && (
                <View className="flex-1">
                  <Text className="text-[10px] font-bold text-brand-black uppercase mb-1">
                    Costo Unitario *
                  </Text>
                  <TextInput
                    value={item.unit_cost}
                    onChangeText={(val) =>
                      onUpdateItem(item.product_id, "unit_cost", val)
                    }
                    placeholder="0.00"
                    keyboardType="numeric"
                    className="border border-brand-border rounded-lg px-3 py-2 bg-white text-brand-black text-xs"
                  />
                </View>
              )}
            </View>
          </View>
        ))
      )}
    </View>
  );
}
