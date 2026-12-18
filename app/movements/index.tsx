import React from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { FileText, Plus } from "lucide-react-native";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";
import { useMovementsList } from "@/features/inventory/hooks/useMovementsList";
import { MovementsListHeader } from "@/features/inventory/components/MovementsListHeader";
import { MovementListCard } from "@/features/inventory/components/MovementListCard";

export default function MovementsListScreen() {
  const {
    movements,
    selectedType,
    datePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    error,
    canRegister,
    handleLoadMore,
    handleFilterChange,
    handlePresetChange,
    handleApplyCustomDates,
    handleRefresh,
  } = useMovementsList();

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8">
        <FlatList
          data={isLoading ? [] : movements}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MovementListCard item={item} />}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={
            <MovementsListHeader
              selectedType={selectedType}
              onSelectType={handleFilterChange}
              datePreset={datePreset}
              customStart={customStart}
              customEnd={customEnd}
              onSelectPreset={handlePresetChange}
              onChangeCustomStart={setCustomStart}
              onChangeCustomEnd={setCustomEnd}
              onApplyCustom={handleApplyCustomDates}
              error={error}
            />
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={["#DC2626"]}
            />
          }
          ListFooterComponent={
            isLoading ? undefined : (
              <ListPaginationFooter
                itemCount={movements.length}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel="movimientos"
              />
            )
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center py-14">
                <ActivityIndicator size="large" color="#A16207" />
                <Text className="text-brand-gray text-xs mt-3">
                  Cargando movimientos...
                </Text>
              </View>
            ) : (
              <View className="items-center justify-center py-12 px-6">
                <View className="w-14 h-14 rounded-2xl bg-gray-100 items-center justify-center mb-3">
                  <FileText size={28} color="#9CA3AF" />
                </View>
                <Text className="text-brand-black font-bold text-base text-center">
                  No se registraron movimientos
                </Text>
                <Text className="text-brand-gray text-xs text-center mt-1">
                  No hay movimientos que coincidan con el filtro seleccionado.
                </Text>
                {canRegister && (
                  <TouchableOpacity
                    onPress={() => router.push("/inventory/movement-new")}
                    className="bg-brand-black px-4 py-2.5 rounded-xl mt-4 flex-row items-center"
                  >
                    <Plus size={16} color="#FFFFFF" />
                    <Text className="text-white font-bold text-xs ml-1.5">
                      Registrar Primer Movimiento
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )
          }
        />
      </View>
    </View>
  );
}
