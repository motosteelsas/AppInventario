import React from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  RETURN_OWNERS,
  RETURN_PLATFORMS,
} from "@/features/returns/services/returnService";
import { ReturnOwner, ReturnPlatform, ReturnStatus } from "@/types/database";
import { DateRangePreset } from "@/utils/dateFormat";
import { DateRangeFilterBar } from "@/components/DateRangeFilterBar";
import { ReturnsSummary } from "@/features/returns/hooks/useReturnsList";
import { ReturnsSummaryCards } from "@/features/returns/components/ReturnsSummaryCards";
import { Plus, Search, X } from "lucide-react-native";

const STATUS_FILTER_OPTIONS: { status: ReturnStatus; label: string }[] = [
  { status: "pending", label: "Pendientes" },
  { status: "restocked", label: "Reingresadas" },
  { status: "delivered_to_owner", label: "Entregadas a Jhon" },
  { status: "damaged", label: "Dañadas" },
];

interface ReturnsFiltersHeaderProps {
  canCreate: boolean;
  summary: ReturnsSummary;
  search: string;
  onChangeSearch: (text: string) => void;
  ownerFilter: ReturnOwner | "all";
  onChangeOwnerFilter: (owner: ReturnOwner | "all") => void;
  statusFilter: ReturnStatus | "all";
  onChangeStatusFilter: (status: ReturnStatus | "all") => void;
  platformFilter: ReturnPlatform | "all";
  onChangePlatformFilter: (platform: ReturnPlatform | "all") => void;
  datePreset: DateRangePreset;
  customStart: string;
  customEnd: string;
  onSelectDatePreset: (preset: DateRangePreset) => void;
  onChangeCustomStart: (value: string) => void;
  onChangeCustomEnd: (value: string) => void;
  onApplyCustomDates: () => void;
  errorMessage: string | null;
}

/** Header for the returns list: KPI summary, search input, filter chips, and date range bar. */
export function ReturnsFiltersHeader({
  canCreate,
  summary,
  search,
  onChangeSearch,
  ownerFilter,
  onChangeOwnerFilter,
  statusFilter,
  onChangeStatusFilter,
  platformFilter,
  onChangePlatformFilter,
  datePreset,
  customStart,
  customEnd,
  onSelectDatePreset,
  onChangeCustomStart,
  onChangeCustomEnd,
  onApplyCustomDates,
  errorMessage,
}: ReturnsFiltersHeaderProps) {
  return (
    <View className="pt-4 md:pt-8">
      {/* Encabezado y botón Crear */}
      <View className="flex-row items-center justify-between mb-4 gap-3 flex-wrap">
        <View>
          <Text className="text-xl font-black text-brand-black">
            Gestión de Devoluciones
          </Text>
          <Text className="text-brand-gray text-xs">
            Control por plataforma y propietario (MotoSteel / Jhon)
          </Text>
        </View>

        {canCreate && (
          <TouchableOpacity
            onPress={() => router.push("/returns/new" as any)}
            className="bg-brand-black px-4 py-3 rounded-xl flex-row items-center shadow-sm active:bg-neutral-800"
          >
            <Plus size={16} color="#EAD32D" />
            <Text className="text-white font-bold text-xs ml-1.5">
              Registrar Devolución
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <ReturnsSummaryCards summary={summary} />

      {/* Buscador */}
      <View className="flex-row items-center border border-brand-border bg-white rounded-xl px-3 py-2.5 mb-3 shadow-sm">
        <Search size={18} color="#6B7280" />
        <TextInput
          value={search}
          onChangeText={onChangeSearch}
          placeholder="Buscar por producto, plataforma, motivo o #DEV..."
          placeholderTextColor="#9CA3AF"
          className="flex-1 ml-2 text-brand-black text-sm"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => onChangeSearch("")}>
            <X size={16} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filtros por Propietario y Estado */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="flex-grow-0 mb-2"
        contentContainerStyle={{ gap: 6 }}
      >
        <TouchableOpacity
          onPress={() => onChangeOwnerFilter("all")}
          className={`px-3 py-1.5 rounded-xl ${
            ownerFilter === "all"
              ? "bg-brand-black"
              : "bg-white border border-brand-border"
          }`}
        >
          <Text
            className={`text-xs font-bold ${
              ownerFilter === "all" ? "text-white" : "text-brand-black"
            }`}
          >
            Todos (Dueño)
          </Text>
        </TouchableOpacity>
        {RETURN_OWNERS.map((owner) => (
          <TouchableOpacity
            key={owner}
            onPress={() => onChangeOwnerFilter(owner)}
            className={`px-3 py-1.5 rounded-xl ${
              ownerFilter === owner
                ? "bg-brand-black"
                : "bg-white border border-brand-border"
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                ownerFilter === owner ? "text-brand-gold" : "text-brand-black"
              }`}
            >
              {owner}
            </Text>
          </TouchableOpacity>
        ))}

        {STATUS_FILTER_OPTIONS.map(({ status, label }) => {
          const active = statusFilter === status;
          return (
            <TouchableOpacity
              key={status}
              onPress={() => onChangeStatusFilter(active ? "all" : status)}
              className={`px-3 py-1.5 rounded-xl ${
                active
                  ? "bg-amber-600"
                  : "bg-white border border-brand-border"
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  active ? "text-white" : "text-brand-gray"
                }`}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Filtros por Plataforma */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="flex-grow-0 mb-2"
        contentContainerStyle={{ gap: 6 }}
      >
        <TouchableOpacity
          onPress={() => onChangePlatformFilter("all")}
          className={`px-2.5 py-1 rounded-lg ${
            platformFilter === "all"
              ? "bg-gray-800"
              : "bg-gray-100 border border-gray-200"
          }`}
        >
          <Text
            className={`text-[11px] font-semibold ${
              platformFilter === "all" ? "text-white" : "text-brand-gray"
            }`}
          >
            Todas las plataformas
          </Text>
        </TouchableOpacity>
        {RETURN_PLATFORMS.map((plat) => {
          const active = platformFilter === plat;
          return (
            <TouchableOpacity
              key={plat}
              onPress={() => onChangePlatformFilter(active ? "all" : plat)}
              className={`px-2.5 py-1 rounded-lg ${
                active
                  ? "bg-gray-800"
                  : "bg-gray-100 border border-gray-200"
              }`}
            >
              <Text
                className={`text-[11px] font-semibold ${
                  active ? "text-white" : "text-brand-gray"
                }`}
              >
                {plat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <DateRangeFilterBar
        preset={datePreset}
        customStart={customStart}
        customEnd={customEnd}
        onSelectPreset={onSelectDatePreset}
        onChangeCustomStart={onChangeCustomStart}
        onChangeCustomEnd={onChangeCustomEnd}
        onApplyCustom={onApplyCustomDates}
      />

      {errorMessage ? (
        <View className="bg-red-50 border border-red-200 p-3 rounded-xl mb-3">
          <Text className="text-red-700 text-xs font-medium">
            {errorMessage}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
