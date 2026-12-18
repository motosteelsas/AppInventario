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
import {
  AlertCircle,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";
import { ConfirmModal } from "@/components/ConfirmModal";
import { InventoryFiltersPanel } from "@/components/InventoryFiltersPanel";
import {
  InactiveProductCard,
  ProductGroupCard,
} from "@/features/products/components/ProductCards";
import { useProductsCatalog } from "@/features/products/hooks/useProductsCatalog";
import { hasPermission } from "@/constants/permissions";

export default function ProductsListScreen() {
  const { role } = useAuth();
  const canCreateProduct = hasPermission(role, "products:create");

  const {
    statusTab,
    inactiveProducts,
    pendingRestore,
    setPendingRestore,
    isRestoring,
    search,
    brandFilter,
    motoRefFilter,
    variantMode,
    sortBy,
    warehouseFilter,
    warehouseOptions,
    filtersOpen,
    setFiltersOpen,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    error,
    warehouseBreakdown,
    filteredProducts,
    groupedProducts,
    handleBrandChange,
    handleMotoRefChange,
    handleVariantModeChange,
    handleSortChange,
    handleWarehouseChange,
    handleTabChange,
    handleSearchChange,
    handleClearSearch,
    handleLoadMore,
    handleResetFilters,
    handleRefresh,
    confirmRestoreProduct,
  } = useProductsCatalog();

  const isTrashTab = statusTab === "inactive";
  const hasActiveFilters =
    Boolean(search || brandFilter || motoRefFilter) ||
    variantMode !== "all" ||
    warehouseFilter !== "all";

  const listHeader = (
    <View className="pt-4 md:pt-8">
      {/* Barra de Búsqueda y Botón Crear */}
      <View className="flex-row items-center mb-3 gap-2">
        <View className="flex-1 flex-row items-center border border-brand-border bg-white rounded-xl px-3 py-2.5 shadow-sm">
          <Search size={18} color="#6B7280" />
          <TextInput
            value={search}
            onChangeText={handleSearchChange}
            placeholder={
              isTrashTab
                ? "Buscar en papelera por nombre, marca, moto o variación..."
                : "Buscar producto, marca, moto o variación..."
            }
            placeholderTextColor="#9CA3AF"
            className="flex-1 ml-2 text-brand-black text-sm"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={handleClearSearch}>
              <X size={16} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        {canCreateProduct && (
          <TouchableOpacity
            onPress={() => router.push("/products/new")}
            className="bg-brand-gold hover:bg-brand-goldHover px-4 py-3 rounded-xl flex-row items-center justify-center shadow-sm cursor-pointer"
          >
            <Plus size={18} color="#111111" />
            <Text className="text-brand-black font-black text-xs ml-1.5 hidden sm:flex">
              Nuevo Producto
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Selector Activos / Inactivos (Papelera) */}
      <View className="flex-row bg-gray-100 p-1 rounded-xl border border-brand-border mb-4">
        <TouchableOpacity
          onPress={() => handleTabChange("active")}
          className={`flex-1 py-2 rounded-lg flex-row items-center justify-center cursor-pointer ${
            !isTrashTab ? "bg-brand-black shadow-sm" : ""
          }`}
        >
          <Package size={14} color={!isTrashTab ? "#EAD32D" : "#6B7280"} />
          <Text
            className={`text-xs font-bold ml-1.5 ${
              !isTrashTab ? "text-brand-gold" : "text-brand-gray"
            }`}
          >
            Activos
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => handleTabChange("inactive")}
          className={`flex-1 py-2 rounded-lg flex-row items-center justify-center cursor-pointer ${
            isTrashTab ? "bg-brand-black shadow-sm" : ""
          }`}
        >
          <Trash2 size={14} color={isTrashTab ? "#EAD32D" : "#6B7280"} />
          <Text
            className={`text-xs font-bold ml-1.5 ${
              isTrashTab ? "text-brand-gold" : "text-brand-gray"
            }`}
          >
            Inactivos (Papelera)
          </Text>
        </TouchableOpacity>
      </View>

      {/* Panel de Filtros y Ordenamiento (solo para catálogo activo) */}
      {!isTrashTab && (
        <InventoryFiltersPanel
          brandFilter={brandFilter}
          motoRefFilter={motoRefFilter}
          variantMode={variantMode}
          sortBy={sortBy}
          warehouseFilter={warehouseFilter}
          warehouseOptions={warehouseOptions}
          isOpen={filtersOpen}
          onToggleOpen={() => setFiltersOpen((prev) => !prev)}
          onBrandChange={handleBrandChange}
          onMotoRefChange={handleMotoRefChange}
          onVariantModeChange={handleVariantModeChange}
          onSortChange={handleSortChange}
          onWarehouseChange={handleWarehouseChange}
          onReset={handleResetFilters}
        />
      )}

      {/* Mensaje de Error */}
      {error && (
        <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
          <AlertCircle size={18} color="#DC2626" />
          <Text className="text-red-700 text-xs ml-2 flex-1">{error}</Text>
        </View>
      )}
    </View>
  );

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8">
        <FlatList
          data={
            isLoading
              ? []
              : ((isTrashTab ? inactiveProducts : groupedProducts) as any[])
          }
          keyExtractor={(item: any) => (isTrashTab ? item.id : item.key)}
          renderItem={({ item }: { item: any }) =>
            isTrashTab ? (
              <InactiveProductCard
                item={item}
                canRestore={canCreateProduct}
                onPressRestore={setPendingRestore}
              />
            ) : (
              <ProductGroupCard
                group={item}
                warehouseBreakdown={warehouseBreakdown}
                canCreateProduct={canCreateProduct}
              />
            )
          }
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={listHeader}
          ListFooterComponent={
            isLoading ? undefined : (
              <ListPaginationFooter
                itemCount={
                  isTrashTab ? inactiveProducts.length : filteredProducts.length
                }
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel={isTrashTab ? "productos inactivos" : "productos"}
              />
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={["#EAD32D"]}
            />
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center py-14">
                <ActivityIndicator size="large" color="#EAD32D" />
                <Text className="text-brand-gray text-xs mt-3">
                  {isTrashTab ? "Cargando papelera..." : "Cargando productos..."}
                </Text>
              </View>
            ) : (
              <View className="items-center justify-center py-12 px-4 bg-white rounded-2xl border border-brand-border">
                {isTrashTab ? (
                  <Trash2 size={40} color="#9CA3AF" />
                ) : (
                  <Package size={40} color="#9CA3AF" />
                )}
                <Text className="text-brand-black font-bold text-base mt-3 text-center">
                  {isTrashTab
                    ? "La papelera está vacía"
                    : "No se encontraron productos"}
                </Text>
                <Text className="text-brand-gray text-xs text-center mt-1">
                  {isTrashTab
                    ? search
                      ? "No hay productos inactivos que coincidan con la búsqueda."
                      : "No hay productos eliminados lógicamente."
                    : hasActiveFilters
                    ? "No hay productos ni variaciones que coincidan con los filtros."
                    : "No hay productos registrados en el inventario."}
                </Text>
                {!isTrashTab && canCreateProduct && !search && (
                  <TouchableOpacity
                    onPress={() => router.push("/products/new")}
                    className="bg-brand-gold px-4 py-2.5 rounded-xl mt-4 flex-row items-center cursor-pointer"
                  >
                    <Plus size={16} color="#111111" />
                    <Text className="text-brand-black font-black text-xs ml-1.5">
                      Crear Primer Producto
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )
          }
        />
      </View>

      <ConfirmModal
        visible={pendingRestore !== null}
        title="Restaurar Producto"
        message={`¿Desea reactivar "${pendingRestore?.name}${
          pendingRestore?.variant ? ` (${pendingRestore.variant})` : ""
        }" en el catálogo activo?`}
        confirmLabel="Restaurar"
        isLoading={isRestoring}
        onConfirm={confirmRestoreProduct}
        onCancel={() => !isRestoring && setPendingRestore(null)}
      />
    </View>
  );
}
