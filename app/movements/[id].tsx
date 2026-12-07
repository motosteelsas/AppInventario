import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { inventoryService, FullMovementDetail } from "@/features/inventory/services/inventoryService";
import { MovementType } from "@/types/database";
import {
  ArrowLeft,
  ArrowDownLeft,
  ArrowUpRight,
  ArrowLeftRight,
  Calendar,
  User,
  ShieldCheck,
  AlertCircle,
  FileCheck2,
} from "lucide-react-native";
import { formatColombiaDate } from "@/utils/dateFormat";

export default function MovementDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [movement, setMovement] = useState<FullMovementDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const loadDetail = async () => {
      if (!id) return;
      try {
        setIsLoading(true);
        const data = await inventoryService.getMovementDetail(id);
        setMovement(data);
      } catch (err: any) {
        setErrorMessage(err?.message || "Error al cargar el detalle del movimiento.");
      } finally {
        setIsLoading(false);
      }
    };

    loadDetail();
  }, [id]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const renderBadge = (type: MovementType) => {
    switch (type) {
      case "receipt":
        return (
          <View className="flex-row items-center bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-lg">
            <ArrowDownLeft size={14} color="#059669" />
            <Text className="text-emerald-700 font-bold text-xs uppercase ml-1">
              Entrada
            </Text>
          </View>
        );
      case "issue":
        return (
          <View className="flex-row items-center bg-red-50 border border-red-200 px-3 py-1 rounded-lg">
            <ArrowUpRight size={14} color="#DC2626" />
            <Text className="text-red-700 font-bold text-xs uppercase ml-1">
              Salida
            </Text>
          </View>
        );
      case "adjustment_in":
        return (
          <View className="flex-row items-center bg-blue-50 border border-blue-200 px-3 py-1 rounded-lg">
            <ArrowLeftRight size={14} color="#2563EB" />
            <Text className="text-blue-700 font-bold text-xs uppercase ml-1">
              Ajuste Positivo (+)
            </Text>
          </View>
        );
      case "adjustment_out":
        return (
          <View className="flex-row items-center bg-amber-50 border border-amber-200 px-3 py-1 rounded-lg">
            <ArrowLeftRight size={14} color="#D97706" />
            <Text className="text-amber-700 font-bold text-xs uppercase ml-1">
              Ajuste Negativo (-)
            </Text>
          </View>
        );
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#DC2626" />
        <Text className="text-brand-gray text-xs mt-3">Cargando movimiento...</Text>
      </View>
    );
  }

  if (!movement) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <AlertCircle size={36} color="#DC2626" />
        <Text className="text-brand-black font-bold text-base mt-2">
          Movimiento no encontrado
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-4 bg-brand-black px-4 py-2.5 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Regresar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const grandTotal = movement.items.reduce((sum, it) => sum + it.total_cost, 0);

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-5xl mx-auto p-4 md:p-8">
      <TouchableOpacity
        onPress={() => router.back()}
        className="flex-row items-center mb-4 self-start"
      >
        <ArrowLeft size={20} color="#121212" />
        <Text className="text-brand-black font-semibold text-sm ml-2">
          Volver al Historial
        </Text>
      </TouchableOpacity>

      {errorMessage && (
        <View className="flex-row items-center bg-red-50 border border-red-200 p-3.5 rounded-xl mb-4">
          <AlertCircle size={18} color="#DC2626" />
          <Text className="text-red-700 text-xs ml-2 flex-1">{errorMessage}</Text>
        </View>
      )}

      {/* Encabezado Inmutable */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
        <View className="flex-row items-center justify-between mb-3">
          <Text className="text-2xl font-black text-brand-black">
            Movimiento #{movement.movement_number}
          </Text>
          {renderBadge(movement.movement_type)}
        </View>

        <View className="flex-row items-center bg-gray-50 p-2.5 rounded-xl mb-3 border border-gray-100">
          <ShieldCheck size={16} color="#16A34A" />
          <Text className="text-gray-700 text-xs ml-2 font-medium">
            Registro inmutable confirmado por el motor PostgreSQL.
          </Text>
        </View>

        <View className="gap-2 pt-2 border-t border-gray-100">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Calendar size={14} color="#6B7280" />
              <Text className="text-brand-gray text-xs ml-1.5">Fecha y Hora:</Text>
            </View>
            <Text className="text-brand-black font-semibold text-xs">
              {formatColombiaDate(movement.created_at, { withSeconds: true })}
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center">
              <User size={14} color="#6B7280" />
              <Text className="text-brand-gray text-xs ml-1.5">Responsable:</Text>
            </View>
            <Text className="text-brand-black font-semibold text-xs">
              {movement.user_name}
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="text-brand-gray text-xs">Bodega:</Text>
            <Text className="text-brand-black font-semibold text-xs">
              {movement.warehouse_name}
            </Text>
          </View>

          {movement.reference ? (
            <View className="flex-row items-center justify-between">
              <Text className="text-brand-gray text-xs">Referencia:</Text>
              <Text className="text-brand-black font-semibold text-xs">
                {movement.reference}
              </Text>
            </View>
          ) : null}

          {movement.notes ? (
            <View className="mt-1 pt-2 border-t border-gray-100">
              <Text className="text-brand-gray text-[11px] font-bold uppercase mb-0.5">
                Observaciones / Justificación:
              </Text>
              <Text className="text-brand-black text-xs italic">
                {movement.notes}
              </Text>
            </View>
          ) : null}
        </View>
      </View>

      {/* Artículos Incluidos */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-6">
        <View className="flex-row items-center justify-between mb-4">
          <Text className="text-base font-black text-brand-black">
            Productos ({movement.items.length})
          </Text>
          <Text className="text-xs font-bold text-brand-black">
            Total: {formatCurrency(grandTotal)}
          </Text>
        </View>

        {movement.items.map((item, index) => (
          <View
            key={item.id}
            className="py-3 border-b border-gray-100 last:border-b-0"
          >
            <View className="flex-row items-center justify-between">
              <Text className="text-brand-black font-bold text-sm flex-1 mr-2">
                {index + 1}. {item.product_name}
              </Text>
              <Text className="text-brand-black font-black text-sm">
                {formatCurrency(item.total_cost)}
              </Text>
            </View>
            <View className="flex-row items-center justify-between mt-1">
              <Text className="text-brand-gray text-xs">
                Cantidad: <Text className="font-semibold text-brand-black">{Math.round(Number(item.quantity)).toLocaleString("es-CO")}</Text>
              </Text>
              <Text className="text-brand-gray text-xs">
                Costo Unitario: <Text className="font-semibold text-brand-black">{formatCurrency(item.unit_cost)}</Text>
              </Text>
            </View>
          </View>
        ))}
      </View>
      </View>
    </ScrollView>
  );
}
