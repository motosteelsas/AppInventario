import React from "react";
import { Switch, Text, View } from "react-native";
import { AlertTriangle, Info } from "lucide-react-native";
import { ReturnCondition, ReturnOwner } from "@/types/database";

interface ReturnOwnerImpactBannerProps {
  owner: ReturnOwner | null;
  condition: ReturnCondition;
  restockToInventory: boolean;
  onChangeRestock: (value: boolean) => void;
}

/** Shows inventory impact rule or restock toggle based on owner and condition. */
export function ReturnOwnerImpactBanner({
  owner,
  condition,
  restockToInventory,
  onChangeRestock,
}: ReturnOwnerImpactBannerProps) {
  if (owner === "Jhon") {
    return (
      <View className="flex-row items-center bg-blue-50 border border-blue-200 p-3.5 rounded-xl">
        <Info size={18} color="#2563EB" />
        <Text className="text-blue-800 text-xs ml-2 flex-1 font-medium">
          Los productos de Jhon se registran únicamente para control y entrega;
          no modifican el stock de Moto Steel.
        </Text>
      </View>
    );
  }

  if (owner === "MotoSteel" && condition === "good") {
    return (
      <View className="flex-row items-center justify-between bg-emerald-50 border border-emerald-200 p-3.5 rounded-xl">
        <View className="flex-1 mr-3">
          <Text className="text-emerald-900 font-bold text-xs">
            Reingresar unidades al inventario vendible
          </Text>
          <Text className="text-emerald-700 text-[11px] mt-0.5">
            Suma automáticamente al stock de MotoSteel mediante movimiento
            auditado.
          </Text>
        </View>
        <Switch
          value={restockToInventory}
          onValueChange={onChangeRestock}
          trackColor={{ false: "#D1D5DB", true: "#059669" }}
        />
      </View>
    );
  }

  if (owner === "MotoSteel") {
    return (
      <View className="flex-row items-center bg-amber-50 border border-amber-200 p-3.5 rounded-xl">
        <AlertTriangle size={18} color="#D97706" />
        <Text className="text-amber-800 text-xs ml-2 flex-1 font-medium">
          Por su condición ({condition === "damaged" ? "dañado" : "incompleto"}
          ), no se sumará automáticamente al stock vendible.
        </Text>
      </View>
    );
  }

  return null;
}
