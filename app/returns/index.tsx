import React from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Text,
  View,
} from "react-native";
import { RotateCcw } from "lucide-react-native";
import { ListPaginationFooter } from "@/components/ListPaginationFooter";
import { useReturnsList } from "@/features/returns/hooks/useReturnsList";
import { ReturnsFiltersHeader } from "@/features/returns/components/ReturnsFiltersHeader";
import { ReturnListCard } from "@/features/returns/components/ReturnListCard";

export default function ReturnsListScreen() {
  const {
    returnsList,
    ownerFilter,
    setOwnerFilter,
    platformFilter,
    setPlatformFilter,
    statusFilter,
    setStatusFilter,
    datePreset,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    search,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    errorMessage,
    canCreate,
    summary,
    handleLoadMore,
    handleSearchChange,
    handleSelectDatePreset,
    handleApplyCustomDates,
    handleRefresh,
  } = useReturnsList();

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-8">
        <FlatList
          data={isLoading ? [] : returnsList}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <ReturnListCard item={item} />}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 24 }}
          ListHeaderComponent={
            <ReturnsFiltersHeader
              canCreate={canCreate}
              summary={summary}
              search={search}
              onChangeSearch={handleSearchChange}
              ownerFilter={ownerFilter}
              onChangeOwnerFilter={setOwnerFilter}
              statusFilter={statusFilter}
              onChangeStatusFilter={setStatusFilter}
              platformFilter={platformFilter}
              onChangePlatformFilter={setPlatformFilter}
              datePreset={datePreset}
              customStart={customStart}
              customEnd={customEnd}
              onSelectDatePreset={handleSelectDatePreset}
              onChangeCustomStart={setCustomStart}
              onChangeCustomEnd={setCustomEnd}
              onApplyCustomDates={handleApplyCustomDates}
              errorMessage={errorMessage}
            />
          }
          ListFooterComponent={
            isLoading ? undefined : (
              <ListPaginationFooter
                itemCount={returnsList.length}
                hasMore={hasMore}
                isLoadingMore={isLoadingMore}
                onLoadMore={handleLoadMore}
                itemLabel="devoluciones"
              />
            )
          }
          ListEmptyComponent={
            isLoading ? (
              <View className="items-center justify-center py-14">
                <ActivityIndicator size="large" color="#A16207" />
                <Text className="text-brand-gray text-xs mt-3">
                  Cargando devoluciones...
                </Text>
              </View>
            ) : (
              <View className="items-center justify-center py-12 bg-white rounded-2xl border border-brand-border">
                <RotateCcw size={40} color="#9CA3AF" />
                <Text className="text-brand-black font-bold text-base mt-3">
                  Sin devoluciones registradas
                </Text>
                <Text className="text-brand-gray text-xs text-center mt-1 px-6">
                  No hay devoluciones que coincidan con los filtros seleccionados.
                </Text>
              </View>
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              colors={["#A16207"]}
            />
          }
        />
      </View>
    </View>
  );
}
