import React from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { RotateCcw } from "lucide-react-native";
import {
  RETURN_OWNERS,
  RETURN_PLATFORMS,
} from "@/features/returns/services/returnService";
import { SelectDropdown } from "@/components/SelectDropdown";
import { ReturnCondition, ReturnOwner, ReturnPlatform } from "@/types/database";
import { SUGGESTED_REASONS } from "@/features/returns/hooks/useNewReturnForm";
import { ReturnOwnerImpactBanner } from "@/features/returns/components/ReturnOwnerImpactBanner";

const CONDITION_OPTIONS: { id: ReturnCondition; label: string }[] = [
  { id: "good", label: "Buen estado" },
  { id: "damaged", label: "Dañado" },
  { id: "incomplete", label: "Incompleto" },
];

interface ReturnFormHeaderCardProps {
  warehouseName: string;
  owner: ReturnOwner | null;
  onSelectOwner: (owner: ReturnOwner) => void;
  platform: ReturnPlatform | null;
  onSelectPlatform: (platform: ReturnPlatform) => void;
  condition: ReturnCondition;
  onSelectCondition: (condition: ReturnCondition) => void;
  restockToInventory: boolean;
  onChangeRestock: (value: boolean) => void;
  reason: string;
  onChangeReason: (value: string) => void;
  notes: string;
  onChangeNotes: (value: string) => void;
}

/** Primary metadata form card for owner, platform, physical condition, reason, and notes. */
export function ReturnFormHeaderCard({
  warehouseName,
  owner,
  onSelectOwner,
  platform,
  onSelectPlatform,
  condition,
  onSelectCondition,
  restockToInventory,
  onChangeRestock,
  reason,
  onChangeReason,
  notes,
  onChangeNotes,
}: ReturnFormHeaderCardProps) {
  return (
    <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
      <View className="flex-row items-center mb-1">
        <RotateCcw size={20} color="#A16207" />
        <Text className="text-xl font-black text-brand-black ml-2">
          Registrar Devolución
        </Text>
      </View>
      <Text className="text-brand-gray text-xs mb-4">
        Bodega de recepción:{" "}
        <Text className="font-semibold text-brand-black">{warehouseName}</Text>
      </Text>

      <View className="gap-4">
        <SelectDropdown<ReturnOwner>
          label="¿A quién pertenece el producto?"
          placeholder="Seleccione propietario (MotoSteel o Jhon)..."
          value={owner}
          required
          testID="return-owner-dropdown"
          options={RETURN_OWNERS.map((o) => ({
            label: o,
            value: o,
            description:
              o === "MotoSteel"
                ? "Inventario propio de Moto Steel (puede reingresar a stock)"
                : "Mercancía perteneciente a Jhon (solo registro para entrega)",
          }))}
          onSelect={onSelectOwner}
        />

        <SelectDropdown<ReturnPlatform>
          label="Plataforma de origen"
          placeholder="Seleccione plataforma de venta..."
          value={platform}
          required
          testID="return-platform-dropdown"
          options={RETURN_PLATFORMS.map((p) => ({
            label: p,
            value: p,
          }))}
          onSelect={onSelectPlatform}
        />

        {/* Condición del producto devuelto */}
        <View>
          <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
            Condición Física del Producto *
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {CONDITION_OPTIONS.map((c) => {
              const active = condition === c.id;
              return (
                <TouchableOpacity
                  key={c.id}
                  onPress={() => onSelectCondition(c.id)}
                  className={`px-3.5 py-2 rounded-xl border ${
                    active
                      ? "bg-brand-black border-brand-black"
                      : "bg-gray-50 border-brand-border"
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? "text-brand-gold" : "text-brand-black"
                    }`}
                  >
                    {c.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <ReturnOwnerImpactBanner
          owner={owner}
          condition={condition}
          restockToInventory={restockToInventory}
          onChangeRestock={onChangeRestock}
        />

        {/* Motivo */}
        <View>
          <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
            Motivo de la Devolución (Opcional)
          </Text>
          <View className="flex-row flex-wrap gap-1.5 mb-2">
            {SUGGESTED_REASONS.map((preset) => (
              <TouchableOpacity
                key={preset}
                onPress={() => onChangeReason(preset)}
                className={`px-2.5 py-1 rounded-full border ${
                  reason === preset
                    ? "bg-amber-100 border-amber-300"
                    : "bg-gray-50 border-brand-border"
                }`}
              >
                <Text className="text-[11px] font-medium text-brand-black">
                  {preset}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={reason}
            onChangeText={onChangeReason}
            placeholder="Ej: Cliente canceló o transportadora no entregó..."
            placeholderTextColor="#9CA3AF"
            className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs"
          />
        </View>

        {/* Observaciones */}
        <View>
          <Text className="text-[11px] font-bold text-brand-black uppercase tracking-wider mb-1.5">
            Observaciones (Opcional)
          </Text>
          <TextInput
            value={notes}
            onChangeText={onChangeNotes}
            placeholder="Detalles del estado del empaque o revisión..."
            placeholderTextColor="#9CA3AF"
            multiline
            numberOfLines={2}
            className="border border-brand-border rounded-xl px-3.5 py-2.5 bg-gray-50 text-brand-black text-xs"
          />
        </View>
      </View>
    </View>
  );
}
