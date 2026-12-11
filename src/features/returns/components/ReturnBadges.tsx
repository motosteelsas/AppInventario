import React from "react";
import { Text, View } from "react-native";
import { ReturnCondition, ReturnOwner, ReturnStatus } from "@/types/database";

export function getReturnStatusLabel(status: ReturnStatus): string {
  switch (status) {
    case "pending":
      return "Pendiente";
    case "restocked":
      return "Reingresada a stock";
    case "delivered_to_owner":
      return "Entregada a Jhon";
    case "damaged":
      return "Dañada";
  }
}

export function getReturnConditionLabel(condition: ReturnCondition): string {
  switch (condition) {
    case "good":
      return "Buen estado";
    case "damaged":
      return "Dañado";
    case "incomplete":
      return "Incompleto";
  }
}

export function OwnerBadge({ owner }: { owner: ReturnOwner }) {
  const isMotoSteel = owner === "MotoSteel";
  return (
    <View
      className={`px-2.5 py-0.5 rounded-md border ${
        isMotoSteel
          ? "bg-brand-black border-brand-black"
          : "bg-blue-50 border-blue-200"
      }`}
    >
      <Text
        className={`text-[10px] font-bold uppercase ${
          isMotoSteel ? "text-brand-gold" : "text-blue-700"
        }`}
      >
        {owner}
      </Text>
    </View>
  );
}

export function ReturnStatusBadge({ status }: { status: ReturnStatus }) {
  const styles: Record<ReturnStatus, { box: string; text: string }> = {
    pending: {
      box: "bg-amber-50 border-amber-200",
      text: "text-amber-800",
    },
    restocked: {
      box: "bg-emerald-50 border-emerald-200",
      text: "text-emerald-700",
    },
    delivered_to_owner: {
      box: "bg-indigo-50 border-indigo-200",
      text: "text-indigo-700",
    },
    damaged: {
      box: "bg-red-50 border-red-200",
      text: "text-red-700",
    },
  };

  const s = styles[status];
  return (
    <View className={`px-2.5 py-0.5 rounded-md border ${s.box}`}>
      <Text className={`text-[10px] font-bold uppercase ${s.text}`}>
        {getReturnStatusLabel(status)}
      </Text>
    </View>
  );
}
