import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";

interface ListPaginationFooterProps {
  itemCount: number;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
  itemLabel?: string;
}

/**
 * Pie de lista reutilizable para paginación incremental ("Cargar más")
 * compatible con Web, iOS y Android.
 */
export function ListPaginationFooter({
  itemCount,
  hasMore,
  isLoadingMore,
  onLoadMore,
  itemLabel = "registros",
}: ListPaginationFooterProps) {
  if (itemCount === 0) return null;

  return (
    <View className="items-center py-4 gap-2">
      <Text className="text-[11px] font-semibold text-brand-gray">
        Mostrando {itemCount} {itemLabel}
      </Text>

      {hasMore ? (
        <TouchableOpacity
          onPress={onLoadMore}
          disabled={isLoadingMore}
          className="px-5 py-2.5 rounded-xl bg-brand-black flex-row items-center justify-center"
        >
          {isLoadingMore ? (
            <ActivityIndicator size="small" color="#EAD32D" />
          ) : (
            <Text className="text-xs font-bold text-white">Cargar más</Text>
          )}
        </TouchableOpacity>
      ) : (
        <Text className="text-[11px] text-gray-400">
          No hay más {itemLabel} por cargar
        </Text>
      )}
    </View>
  );
}
