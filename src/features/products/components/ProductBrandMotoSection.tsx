import React from "react";
import { View, Text, TextInput, TouchableOpacity } from "react-native";
import { SUGGESTED_BRANDS } from "@/features/products/constants/productPresets";

interface ProductBrandMotoSectionProps {
  brand: string;
  onChangeBrand: (value: string) => void;
  onToggleBrand: (suggested: string) => void;
  motorcycleReference: string;
  onChangeMotorcycleReference: (value: string) => void;
}

/** Optional brand, motorcycle compatibility reference, and quick brand chips. */
export function ProductBrandMotoSection({
  brand,
  onChangeBrand,
  onToggleBrand,
  motorcycleReference,
  onChangeMotorcycleReference,
}: ProductBrandMotoSectionProps) {
  return (
    <View className="mb-6 p-4 rounded-2xl bg-gray-50 border border-brand-border">
      <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-3">
        Marca y Referencia de la Moto (Opcional)
      </Text>

      <View className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-3">
        <View>
          <Text className="text-[11px] font-bold text-brand-gray uppercase mb-1.5">
            Marca de la Moto
          </Text>
          <TextInput
            value={brand}
            onChangeText={onChangeBrand}
            placeholder="Ej: Yamaha, Bajaj, Honda, Universal..."
            placeholderTextColor="#9CA3AF"
            className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-white text-brand-black text-sm focus:border-brand-black"
          />
        </View>

        <View>
          <Text className="text-[11px] font-bold text-brand-gray uppercase mb-1.5">
            Referencia de la Moto
          </Text>
          <TextInput
            value={motorcycleReference}
            onChangeText={onChangeMotorcycleReference}
            placeholder="Ej: Pulsar NS 200, FZ 2.0, NMAX 155..."
            placeholderTextColor="#9CA3AF"
            className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-white text-brand-black text-sm focus:border-brand-black"
          />
        </View>
      </View>

      <Text className="text-[10px] font-bold text-brand-gray uppercase mb-1.5">
        Marcas Frecuentes:
      </Text>
      <View className="flex-row flex-wrap gap-1.5">
        {SUGGESTED_BRANDS.map((suggestedBrand) => {
          const active =
            brand.trim().toLowerCase() === suggestedBrand.toLowerCase();
          return (
            <TouchableOpacity
              key={suggestedBrand}
              onPress={() => onToggleBrand(suggestedBrand)}
              className={`px-2.5 py-1 rounded-lg border ${
                active
                  ? "bg-brand-black border-brand-black"
                  : "bg-white border-brand-border"
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  active ? "text-brand-gold" : "text-brand-black"
                }`}
              >
                {suggestedBrand}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
