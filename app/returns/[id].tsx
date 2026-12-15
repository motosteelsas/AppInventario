import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { ReturnRecord, returnService } from "@/features/returns/services/returnService";
import {
  OwnerBadge,
  ReturnStatusBadge,
  getReturnConditionLabel,
} from "@/features/returns/components/ReturnBadges";
import { ReturnStatus } from "@/types/database";
import { formatColombiaDate } from "@/utils/dateFormat";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useFeedback } from "@/context/FeedbackContext";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  PackageCheck,
  Store,
  User,
  XCircle,
} from "lucide-react-native";

export default function ReturnDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const { showToast } = useFeedback();
  const [returnRecord, setReturnRecord] = useState<ReturnRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<ReturnStatus | null>(null);

  const canManage = role === "admin" || role === "warehouse";

  const loadDetail = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const data = await returnService.getReturnDetail(id);
      setReturnRecord(data);
    } catch (err: any) {
      setErrorMessage(err?.message || "Error al cargar el detalle de la devolución.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const confirmStatusUpdate = async () => {
    if (!returnRecord || !pendingStatus) return;
    try {
      setIsUpdating(true);
      setActionError(null);
      await returnService.updateReturnStatus(returnRecord.id, pendingStatus);
      showToast("Estado de la devolución actualizado.", "success");
      setPendingStatus(null);
      await loadDetail();
    } catch (err: any) {
      const msg = err?.message || "No se pudo actualizar el estado.";
      setActionError(msg);
      showToast(msg, "error");
      setPendingStatus(null);
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#A16207" />
        <Text className="text-brand-gray text-xs mt-3">
          Cargando detalle de devolución...
        </Text>
      </View>
    );
  }

  if (errorMessage || !returnRecord) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <AlertCircle size={40} color="#DC2626" />
        <Text className="text-brand-black font-bold text-base mt-3 text-center">
          {errorMessage || "Devolución no encontrada"}
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="mt-4 bg-brand-black px-5 py-2.5 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Volver</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-4xl mx-auto p-4 md:p-8">
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center mb-4 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">
            Volver a Devoluciones
          </Text>
        </TouchableOpacity>

        {/* Tarjeta Principal */}
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <View className="flex-row items-center justify-between mb-3 gap-2 flex-wrap">
            <Text className="text-2xl font-black text-brand-black">
              #DEV-{returnRecord.return_number}
            </Text>
            <View className="flex-row items-center gap-2">
              <OwnerBadge owner={returnRecord.owner} />
              <ReturnStatusBadge status={returnRecord.status} />
            </View>
          </View>

          <View className="gap-2 pt-3 border-t border-gray-100">
            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Store size={14} color="#6B7280" />
                <Text className="text-brand-gray text-xs ml-1.5">Plataforma:</Text>
              </View>
              <Text className="text-brand-black font-bold text-xs">
                {returnRecord.platform}
              </Text>
            </View>

            <View className="flex-row items-center justify-between">
              <Text className="text-brand-gray text-xs">Condición:</Text>
              <Text className="text-brand-black font-semibold text-xs">
                {getReturnConditionLabel(returnRecord.condition)}
              </Text>
            </View>

            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <User size={14} color="#6B7280" />
                <Text className="text-brand-gray text-xs ml-1.5">Registrada por:</Text>
              </View>
              <Text className="text-brand-black font-semibold text-xs">
                {returnRecord.user_name}
              </Text>
            </View>

            <View className="flex-row items-center justify-between">
              <View className="flex-row items-center">
                <Calendar size={14} color="#6B7280" />
                <Text className="text-brand-gray text-xs ml-1.5">Fecha:</Text>
              </View>
              <Text className="text-brand-black font-medium text-xs">
                {formatColombiaDate(returnRecord.created_at, { withSeconds: true })}
              </Text>
            </View>

            {returnRecord.reason ? (
              <View className="mt-2 p-3 bg-gray-50 rounded-xl border border-gray-100">
                <Text className="text-[10px] font-bold text-brand-gray uppercase mb-0.5">
                  Motivo
                </Text>
                <Text className="text-xs text-brand-black">{returnRecord.reason}</Text>
              </View>
            ) : null}

            {returnRecord.notes ? (
              <View className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                <Text className="text-[10px] font-bold text-brand-gray uppercase mb-0.5">
                  Observaciones
                </Text>
                <Text className="text-xs text-brand-black">{returnRecord.notes}</Text>
              </View>
            ) : null}

            {returnRecord.movement_id ? (
              <TouchableOpacity
                onPress={() => router.push(`/movements/${returnRecord.movement_id}` as any)}
                className="mt-1 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex-row items-center justify-between"
              >
                <Text className="text-emerald-800 text-xs font-bold">
                  Reingresada al inventario (ver movimiento asociado)
                </Text>
                <Text className="text-emerald-700 text-xs font-black">Ver ›</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {/* Artículos Devueltos */}
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <Text className="text-sm font-black text-brand-black uppercase tracking-wider mb-3">
            Artículos Devueltos ({returnRecord.items.length})
          </Text>
          {returnRecord.items.map((it) => (
            <View
              key={it.id}
              className="flex-row items-center justify-between py-2.5 border-b border-gray-100 last:border-b-0"
            >
              <View className="flex-1 mr-3">
                <Text className="text-brand-black font-bold text-sm">
                  {it.product_name}
                </Text>
                {it.product_variant ? (
                  <Text className="text-brand-gray text-xs">{it.product_variant}</Text>
                ) : null}
              </View>
              <Text className="text-brand-black font-black text-sm">
                {Math.round(it.quantity)} und
              </Text>
            </View>
          ))}
        </View>

        {/* Acciones de seguimiento */}
        {canManage && !returnRecord.restocked ? (
          <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-8">
            <Text className="text-sm font-black text-brand-black uppercase tracking-wider mb-3">
              Seguimiento y Cierre
            </Text>
            {actionError ? (
              <View className="bg-red-50 border border-red-200 p-3 rounded-xl mb-3">
                <Text className="text-red-700 text-xs font-medium">{actionError}</Text>
              </View>
            ) : null}
            <View className="gap-2.5">
              {returnRecord.owner === "MotoSteel" &&
              returnRecord.condition === "good" ? (
                <TouchableOpacity
                  onPress={() => setPendingStatus("restocked")}
                  disabled={isUpdating}
                  className="bg-emerald-700 py-3.5 px-4 rounded-xl flex-row items-center justify-center"
                >
                  <PackageCheck size={16} color="#FFFFFF" />
                  <Text className="text-white font-bold text-xs ml-2">
                    Reingresar a Stock (MotoSteel)
                  </Text>
                </TouchableOpacity>
              ) : null}

              {returnRecord.owner === "Jhon" &&
              returnRecord.status !== "delivered_to_owner" ? (
                <TouchableOpacity
                  onPress={() => setPendingStatus("delivered_to_owner")}
                  disabled={isUpdating}
                  className="bg-indigo-700 py-3.5 px-4 rounded-xl flex-row items-center justify-center"
                >
                  <CheckCircle2 size={16} color="#FFFFFF" />
                  <Text className="text-white font-bold text-xs ml-2">
                    Marcar Entregada a Jhon
                  </Text>
                </TouchableOpacity>
              ) : null}

              {returnRecord.status !== "damaged" ? (
                <TouchableOpacity
                  onPress={() => setPendingStatus("damaged")}
                  disabled={isUpdating}
                  className="bg-red-50 border border-red-200 py-3 px-4 rounded-xl flex-row items-center justify-center"
                >
                  <XCircle size={16} color="#DC2626" />
                  <Text className="text-red-700 font-bold text-xs ml-2">
                    Marcar como Dañada / Pérdida
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>

      <ConfirmModal
        visible={pendingStatus !== null}
        title="Confirmar Cambio de Estado"
        message={
          pendingStatus === "restocked"
            ? `¿Confirma reingresar los artículos de #DEV-${returnRecord.return_number} al inventario vendible de MotoSteel?`
            : pendingStatus === "delivered_to_owner"
            ? `¿Confirma que la devolución #DEV-${returnRecord.return_number} fue entregada a Jhon?`
            : `¿Confirma marcar la devolución #DEV-${returnRecord.return_number} como Dañada / Pérdida?`
        }
        confirmLabel="Confirmar"
        destructive={pendingStatus === "damaged"}
        isLoading={isUpdating}
        onConfirm={confirmStatusUpdate}
        onCancel={() => setPendingStatus(null)}
      />
    </ScrollView>
  );
}
