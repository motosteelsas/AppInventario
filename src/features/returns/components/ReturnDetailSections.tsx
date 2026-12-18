import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { CheckCircle2, PackageCheck, XCircle } from "lucide-react-native";
import { ReturnRecord } from "@/features/returns/services/returnService";
import { ReturnStatus } from "@/types/database";

interface ReturnDetailItemsCardProps {
  items: ReturnRecord["items"];
}

/** Lists returned products and quantities for a return record. */
export function ReturnDetailItemsCard({ items }: ReturnDetailItemsCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <Text className="text-sm font-black text-brand-black uppercase tracking-wider mb-3">
        Artículos Devueltos ({items.length})
      </Text>
      {items.map((it) => (
        <View
          key={it.id}
          className="flex-row items-center justify-between py-2.5 border-b border-gray-100 last:border-b-0"
        >
          <View className="flex-1 mr-3">
            <Text className="text-brand-black font-bold text-sm">
              {it.product_name}
            </Text>
            {it.product_variant ? (
              <Text className="text-brand-gray text-xs">
                {it.product_variant}
              </Text>
            ) : null}
          </View>
          <Text className="text-brand-black font-black text-sm">
            {Math.round(it.quantity)} und
          </Text>
        </View>
      ))}
    </View>
  );
}

interface ReturnDetailActionsCardProps {
  returnRecord: ReturnRecord;
  isUpdating: boolean;
  actionError: string | null;
  onSelectStatus: (status: ReturnStatus) => void;
}

/** Status transition actions card for returns awaiting closure or restock. */
export function ReturnDetailActionsCard({
  returnRecord,
  isUpdating,
  actionError,
  onSelectStatus,
}: ReturnDetailActionsCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-8">
      <Text className="text-sm font-black text-brand-black uppercase tracking-wider mb-3">
        Seguimiento y Cierre
      </Text>
      {actionError ? (
        <View className="bg-red-50 border border-red-200 p-3 rounded-xl mb-3">
          <Text className="text-red-700 text-xs font-medium">
            {actionError}
          </Text>
        </View>
      ) : null}
      <View className="gap-2.5">
        {returnRecord.owner === "MotoSteel" &&
        returnRecord.condition === "good" ? (
          <TouchableOpacity
            onPress={() => onSelectStatus("restocked")}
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
            onPress={() => onSelectStatus("delivered_to_owner")}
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
            onPress={() => onSelectStatus("damaged")}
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
  );
}
