import React from "react";
import { View, Text, TextInput } from "react-native";
import { DollarSign, Tag, Boxes } from "lucide-react-native";

interface SimpleProductFieldsProps {
  initialCost: string;
  onChangeInitialCost: (value: string) => void;
  salePrice: string;
  onChangeSalePrice: (value: string) => void;
  initialQuantity: string;
  onChangeInitialQuantity: (value: string) => void;
}

/** Cost, sale price, and initial stock inputs for a single-SKU product. */
export function SimpleProductFields({
  initialCost,
  onChangeInitialCost,
  salePrice,
  onChangeSalePrice,
  initialQuantity,
  onChangeInitialQuantity,
}: SimpleProductFieldsProps) {
  const fields = [
    {
      key: "initialCost",
      label: "Valor Costo ($)",
      helper: "Costo de compra unitario",
      value: initialCost,
      onChangeText: onChangeInitialCost,
      icon: <DollarSign size={14} color="#16A34A" className="mr-1" />,
    },
    {
      key: "salePrice",
      label: "Precio de Venta ($)",
      helper: "Precio sugerido al cliente",
      value: salePrice,
      onChangeText: onChangeSalePrice,
      icon: <Tag size={14} color="#A16207" className="mr-1" />,
    },
    {
      key: "initialQuantity",
      label: "Cantidad en Stock",
      helper: "Unidades físicas disponibles",
      value: initialQuantity,
      onChangeText: onChangeInitialQuantity,
      icon: <Boxes size={14} color="#111111" className="mr-1" />,
    },
  ];

  return (
    <View className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      {fields.map((field) => (
        <View key={field.key}>
          <View className="flex-row items-center mb-2">
            {field.icon}
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider">
              {field.label}
            </Text>
          </View>
          <TextInput
            value={field.value}
            onChangeText={field.onChangeText}
            placeholder="0"
            placeholderTextColor="#9CA3AF"
            keyboardType="numeric"
            className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm font-semibold focus:border-brand-black"
          />
          <Text className="text-[11px] text-brand-gray mt-1">
            {field.helper}
          </Text>
        </View>
      ))}
    </View>
  );
}
