import React from "react";
import { View, Text, TextInput, TouchableOpacity } from "react-native";
import { Plus, Trash2, CopyCheck } from "lucide-react-native";
import {
  VariantRow,
  SUGGESTED_VARIANTS,
} from "@/features/products/constants/productPresets";

interface VariantsBatchEditorProps {
  baseCost: string;
  onChangeBaseCost: (value: string) => void;
  baseSalePrice: string;
  onChangeBaseSalePrice: (value: string) => void;
  onApplyBasePrices: () => void;
  variantRows: VariantRow[];
  onAddVariantRow: (presetName?: string) => void;
  onRemoveVariantRow: (rowId: string) => void;
  onUpdateVariantRow: (
    rowId: string,
    field: keyof Omit<VariantRow, "id">,
    value: string
  ) => void;
}

const NUMERIC_ROW_FIELDS: {
  key: keyof Pick<
    VariantRow,
    "initialCost" | "salePrice" | "initialQuantity"
  >;
  label: string;
}[] = [
  { key: "initialCost", label: "Valor Costo ($)" },
  { key: "salePrice", label: "Precio Venta ($)" },
  { key: "initialQuantity", label: "Stock Inicial" },
];

/** Batch editor for product variations with base pricing shortcuts and preset chips. */
export function VariantsBatchEditor({
  baseCost,
  onChangeBaseCost,
  baseSalePrice,
  onChangeBaseSalePrice,
  onApplyBasePrices,
  variantRows,
  onAddVariantRow,
  onRemoveVariantRow,
  onUpdateVariantRow,
}: VariantsBatchEditorProps) {
  return (
    <View className="mb-8">
      {/* Atajo para aplicar mismo costo y precio a todas las variaciones */}
      <View className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 mb-5">
        <Text className="text-xs font-bold text-amber-900 uppercase tracking-wider mb-1">
          Valores base opcionales (ahorra tiempo)
        </Text>
        <Text className="text-[11px] text-amber-800 mb-3">
          Si todas las variaciones tienen el mismo costo y precio de venta,
          escríbelos aquí y aplícalos con un clic.
        </Text>
        <View className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
          <View>
            <Text className="text-[11px] font-bold text-brand-black mb-1">
              Valor Costo base ($)
            </Text>
            <TextInput
              value={baseCost}
              onChangeText={onChangeBaseCost}
              placeholder="Ej: 45000"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              className="border border-amber-200 rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
            />
          </View>
          <View>
            <Text className="text-[11px] font-bold text-brand-black mb-1">
              Precio Venta base ($)
            </Text>
            <TextInput
              value={baseSalePrice}
              onChangeText={onChangeBaseSalePrice}
              placeholder="Ej: 75000"
              placeholderTextColor="#9CA3AF"
              keyboardType="numeric"
              className="border border-amber-200 rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
            />
          </View>
          <TouchableOpacity
            onPress={onApplyBasePrices}
            className="bg-brand-black py-2.5 px-4 rounded-xl flex-row items-center justify-center cursor-pointer hover:bg-neutral-800"
          >
            <CopyCheck size={15} color="#EAD32D" />
            <Text className="text-white font-bold text-xs ml-2">
              Aplicar a todas
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Chips rápidos de variaciones comunes */}
      <View className="mb-5">
        <Text className="text-[11px] font-bold text-brand-gray uppercase tracking-wider mb-2">
          Agregar rápido (o escribe cualquier combinación abajo):
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {SUGGESTED_VARIANTS.map((preset) => {
            const alreadyAdded = variantRows.some(
              (r) => r.variant.trim().toLowerCase() === preset.toLowerCase()
            );
            return (
              <TouchableOpacity
                key={preset}
                onPress={() => onAddVariantRow(preset)}
                disabled={alreadyAdded}
                className={`px-3 py-1.5 rounded-full border flex-row items-center cursor-pointer ${
                  alreadyAdded
                    ? "bg-amber-100 border-amber-300"
                    : "bg-gray-50 border-brand-border hover:border-brand-black"
                }`}
              >
                <Plus size={12} color={alreadyAdded ? "#A16207" : "#4B5563"} />
                <Text
                  className={`text-xs font-semibold ml-1 ${
                    alreadyAdded ? "text-amber-900" : "text-brand-black"
                  }`}
                >
                  {preset}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Lista dinámica de filas de variaciones */}
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-xs font-bold text-brand-black uppercase tracking-wider">
          Variaciones ({variantRows.length})
        </Text>
        <TouchableOpacity
          onPress={() => onAddVariantRow()}
          className="flex-row items-center px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 cursor-pointer"
        >
          <Plus size={14} color="#A16207" />
          <Text className="text-amber-900 font-bold text-xs ml-1">
            Agregar variación
          </Text>
        </TouchableOpacity>
      </View>

      <View className="gap-3">
        {variantRows.map((row, idx) => (
          <View
            key={row.id}
            className="p-4 rounded-2xl bg-gray-50 border border-brand-border"
          >
            <View className="flex-row items-center justify-between mb-3">
              <View className="flex-row items-center">
                <View className="w-6 h-6 rounded-full bg-brand-black items-center justify-center mr-2">
                  <Text className="text-brand-gold text-[11px] font-black">
                    {idx + 1}
                  </Text>
                </View>
                <Text className="text-xs font-bold text-brand-black">
                  Variación #{idx + 1}
                </Text>
              </View>
              {variantRows.length > 1 && (
                <TouchableOpacity
                  onPress={() => onRemoveVariantRow(row.id)}
                  className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 cursor-pointer"
                >
                  <Trash2 size={15} color="#DC2626" />
                </TouchableOpacity>
              )}
            </View>

            <View className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <View>
                <Text className="text-[11px] font-bold text-brand-black mb-1">
                  Color / Acabado *
                </Text>
                <TextInput
                  value={row.variant}
                  onChangeText={(txt) =>
                    onUpdateVariantRow(row.id, "variant", txt)
                  }
                  placeholder="Ej: Negro-Cromado"
                  placeholderTextColor="#9CA3AF"
                  className="border border-brand-border rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
                />
              </View>

              {NUMERIC_ROW_FIELDS.map((field) => (
                <View key={field.key}>
                  <Text className="text-[11px] font-bold text-brand-black mb-1">
                    {field.label}
                  </Text>
                  <TextInput
                    value={row[field.key]}
                    onChangeText={(txt) =>
                      onUpdateVariantRow(row.id, field.key, txt)
                    }
                    placeholder="0"
                    placeholderTextColor="#9CA3AF"
                    keyboardType="numeric"
                    className="border border-brand-border rounded-xl px-3 py-2.5 bg-white text-brand-black text-xs font-semibold"
                  />
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}
