import React from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import { Boxes, History, Search, X } from "lucide-react-native";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";
import { InventoryFiltersPanel } from "@/components/InventoryFiltersPanel";
import { useInventoryOverview } from "@/features/inventory/hooks/useInventoryOverview";
import { InventoryQuickActionsBar } from "@/features/inventory/components/InventoryQuickActionsBar";
import { InventoryStockCard } from "@/features/inventory/components/InventoryStockCard";

export default function InventoryOverviewScreen() {
  const {
    displayedItems,
    search,
    brandFilter,
    motoRefFilter,
    variantMode,
    sortBy,
    warehouseFilter,
    warehouseOptions,
    filtersOpen,
    toggleFiltersOpen,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    canRegister,
    handleSearchChange,
    handleBrandChange,
    handleMotoRefChange,
    handleVariantModeChange,
    handleSortChange,
    handleWarehouseChange,
    handleResetFilters,
    handleLoadMore,
    handleRefresh,
  } = useInventoryOverview();

  const listHeader = (
    <View className="pt-4 md:pt-8">
      {canRegister && <InventoryQuickActionsBar />}

      {/* Buscador */}
      <View className="flex-row items-center border border-brand-border bg-white rounded-xl px-3 py-2.5 mb-3 shadow-sm">
        <Search size={18} color="#6B7280" />
        <TextInput
          value={search}
          onChangeText={handleSearchChange}
          placeholder="Buscar producto por nombre..."
          placeholderTextColor="#9CA3AF"
          className="flex-1 ml-2 text-brand-black text-sm"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => handleSearchChange("")}>
            <X size={16} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      <InventoryFiltersPanel
        brandFilter={brandFilter}
        motoRefFilter={motoRefFilter}
        variantMode={variantMode}
        sortBy={sortBy}
        warehouseFilter={warehouseFilter}
        warehouseOptions={warehouseOptions}
        isOpen={filtersOpen}
        onToggleOpen={toggleFiltersOpen}
        onBrandChange={handleBrandChange}
        onMotoRefChange={handleMotoRefChange}
        onVariantModeChange={handleVariantModeChange}
        onSortChange={handleSortChange}
        onWarehouseChange={handleWarehouseChange}
        onReset={handleResetFilters}
      />

      {/* Acceso a Historial General */}
      <TouchableOpacity
        onPress={() => router.push("/movements")}
        className="flex-row items-center justify-between p-3 bg-gray-100 rounded-xl mb-4"
      >
        <View className="flex-row items-center">
          <History size={16} color="#121212" />
          <Text className="text-brand-black font-bold text-xs ml-2">
            Ver Historial Completo de Movimientos
          </Text>
        </View>
        <Text className="text-yellow-700 font-bold text-xs">Consultar ›</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8">
        <FlatList
          data={isLoading ? [] : displayedItems}
          keyExtractor={(item) => `${item.product_id}-${item.warehouse_id}`}
          renderItem={({ item }) => <InventoryStockCard item={item} />}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={listHeader}
          ListFooterComponent={
            isLoading ? undefined : (
              <ListPaginationFooter
                itemCount={displayedItems.length}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel="registros"
              />
            )
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center py-14">
                <ActivityIndicator size="large" color="#A16207" />
                <Text className="text-brand-gray text-xs mt-3">
                  Cargando existencias...
                </Text>
              </View>
            ) : (
              <View className="items-center justify-center py-12 px-6 bg-white rounded-2xl border border-brand-border">
                <Boxes size={36} color="#9CA3AF" />
                <Text className="text-brand-black font-bold text-sm mt-2 text-center">
                  No hay existencias que coincidan con los filtros
                </Text>
              </View>
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={["#DC2626"]}
            />
          }
        />
      </View>
    </View>
  );
}
