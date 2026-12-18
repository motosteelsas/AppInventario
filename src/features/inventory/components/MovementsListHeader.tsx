import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { AlertCircle } from "lucide-react-native";
import { MovementType } from "@/types/database";
import { DateRangePreset } from "@/utils/dateFormat";
import { DateRangeFilterBar } from "@/components/DateRangeFilterBar";

const TYPE_FILTER_TABS: { value: MovementType | "all"; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "receipt", label: "Entradas" },
  { value: "issue", label: "Salidas" },
  { value: "adjustment_in", label: "Ajustes" },
];

interface MovementsListHeaderProps {
  selectedType: MovementType | "all";
  onSelectType: (type: MovementType | "all") => void;
  datePreset: DateRangePreset;
  customStart: string;
  customEnd: string;
  onSelectPreset: (preset: DateRangePreset) => void;
  onChangeCustomStart: (value: string) => void;
  onChangeCustomEnd: (value: string) => void;
  onApplyCustom: () => void;
  error: string | null;
}

/** Header for movements history with type tabs, date range filter, and error banner. */
export function MovementsListHeader({
  selectedType,
  onSelectType,
  datePreset,
  customStart,
  customEnd,
  onSelectPreset,
  onChangeCustomStart,
  onChangeCustomEnd,
  onApplyCustom,
  error,
}: MovementsListHeaderProps) {
  return (
    <View className="pt-4 md:pt-8">
      <View className="flex-row items-center gap-1.5 mb-4 overflow-hidden">
        {TYPE_FILTER_TABS.map((tab) => {
          const active = selectedType === tab.value;
          return (
            <TouchableOpacity
              key={tab.value}
              onPress={() => onSelectType(tab.value)}
              className={`px-3 py-1.5 rounded-xl ${
                active ? "bg-brand-black" : "bg-white border border-brand-border"
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  active ? "text-white" : "text-brand-black"
                }`}
              >
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <DateRangeFilterBar
        preset={datePreset}
        customStart={customStart}
        customEnd={customEnd}
        onSelectPreset={onSelectPreset}
        onChangeCustomStart={onChangeCustomStart}
        onChangeCustomEnd={onChangeCustomEnd}
        onApplyCustom={onApplyCustom}
      />

      {error && (
        <View className="flex-row items-center bg-amber-50 border border-red-200 p-3 rounded-xl mb-4">
          <AlertCircle size={18} color="#A16207" />
          <Text className="text-red-700 text-xs ml-2 flex-1">{error}</Text>
        </View>
      )}
    </View>
  );
}
