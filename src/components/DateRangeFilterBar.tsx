import React from "react";
import { ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { Calendar } from "lucide-react-native";
import { DateRangePreset } from "@/utils/dateFormat";

interface DateRangeFilterBarProps {
  preset: DateRangePreset;
  customStart: string;
  customEnd: string;
  onSelectPreset: (preset: DateRangePreset) => void;
  onChangeCustomStart: (val: string) => void;
  onChangeCustomEnd: (val: string) => void;
  onApplyCustom?: () => void;
}

const PRESETS: Array<{ id: DateRangePreset; label: string }> = [
  { id: "all", label: "Todas las fechas" },
  { id: "today", label: "Hoy" },
  { id: "7d", label: "Últimos 7 días" },
  { id: "month", label: "Este mes" },
  { id: "custom", label: "Rango" },
];

/**
 * Barra reutilizable de filtros por rango de fechas (America/Bogota).
 */
export function DateRangeFilterBar({
  preset,
  customStart,
  customEnd,
  onSelectPreset,
  onChangeCustomStart,
  onChangeCustomEnd,
  onApplyCustom,
}: DateRangeFilterBarProps) {
  return (
    <View className="mb-3">
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="flex-grow-0"
        contentContainerStyle={{ gap: 6, alignItems: "center" }}
      >
        <View className="flex-row items-center mr-1">
          <Calendar size={14} color="#6B7280" />
        </View>
        {PRESETS.map((item) => {
          const active = preset === item.id;
          return (
            <TouchableOpacity
              key={item.id}
              onPress={() => onSelectPreset(item.id)}
              className={`px-3 py-1 rounded-xl ${
                active ? "bg-amber-600" : "bg-white border border-brand-border"
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  active ? "text-white" : "text-brand-gray"
                }`}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {preset === "custom" ? (
        <View className="flex-row items-center gap-2 mt-2">
          <TextInput
            value={customStart}
            onChangeText={onChangeCustomStart}
            placeholder="Desde AAAA-MM-DD"
            placeholderTextColor="#9CA3AF"
            className="flex-1 border border-brand-border bg-white rounded-xl px-3 py-2 text-xs text-brand-black"
          />
          <TextInput
            value={customEnd}
            onChangeText={onChangeCustomEnd}
            placeholder="Hasta AAAA-MM-DD"
            placeholderTextColor="#9CA3AF"
            className="flex-1 border border-brand-border bg-white rounded-xl px-3 py-2 text-xs text-brand-black"
          />
          {onApplyCustom ? (
            <TouchableOpacity
              onPress={onApplyCustom}
              className="bg-brand-black px-3 py-2 rounded-xl"
            >
              <Text className="text-white text-xs font-bold">Aplicar</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
