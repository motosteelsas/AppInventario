import React from "react";
import { View, Text } from "react-native";
import { ReturnsSummary } from "@/features/returns/hooks/useReturnsList";

interface ReturnsSummaryCardsProps {
  summary: ReturnsSummary;
}

/** Displays the 4 KPI summary tiles for currently listed returns. */
export function ReturnsSummaryCards({ summary }: ReturnsSummaryCardsProps) {
  const cards = [
    {
      label: "Total Listado",
      value: summary.total,
      labelClass: "text-brand-gray",
      valueClass: "text-brand-black",
    },
    {
      label: "MotoSteel",
      value: summary.motoSteelCount,
      labelClass: "text-brand-gray",
      valueClass: "text-brand-black",
    },
    {
      label: "Jhon",
      value: summary.jhonCount,
      labelClass: "text-blue-700",
      valueClass: "text-blue-700",
    },
    {
      label: "Pendientes",
      value: summary.pendingCount,
      labelClass: "text-amber-700",
      valueClass: "text-amber-700",
    },
  ];

  return (
    <View className="grid grid-cols-2 md:grid-cols-4 gap-2.5 mb-4">
      {cards.map((card) => (
        <View
          key={card.label}
          className="bg-white p-3.5 rounded-2xl border border-brand-border"
        >
          <Text className={`text-[10px] font-bold uppercase ${card.labelClass}`}>
            {card.label}
          </Text>
          <Text className={`text-xl font-black mt-0.5 ${card.valueClass}`}>
            {card.value}
          </Text>
        </View>
      ))}
    </View>
  );
}
