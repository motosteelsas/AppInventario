import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Plus, Warehouse } from "lucide-react-native";
import { DropdownOption, SelectDropdown } from "@/components/SelectDropdown";
import { ExtendedMovementMode } from "@/features/inventory/hooks/useNewMovementForm";
import { WarehouseItem } from "@/features/inventory/services/inventoryService";

interface TransferWarehousesCardProps {
  movementType: ExtendedMovementMode;
  warehouses: WarehouseItem[];
  warehouseId: string;
  toWarehouseId: string;
  warehouseOptions: Array<DropdownOption<string>>;
  canCreateWarehouse: boolean;
  onSelectSource: (id: string) => void;
  onSelectDestination: (id: string) => void;
  onOpenNewWarehouse: () => void;
}

/**
 * Selectores de bodega origen/destino para traslados o bodega operativa en multi-sede.
 */
export function TransferWarehousesCard({
  movementType,
  warehouses,
  warehouseId,
  toWarehouseId,
  warehouseOptions,
  canCreateWarehouse,
  onSelectSource,
  onSelectDestination,
  onOpenNewWarehouse,
}: TransferWarehousesCardProps) {
  if (movementType === "transfer") {
    return (
      <View className="mb-3 p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl gap-3">
        <View className="flex-row items-center justify-between">
          <View className="flex-row items-center">
            <Warehouse size={15} color="#1D4ED8" />
            <Text className="text-blue-900 font-bold text-xs ml-1.5">
              Bodegas del Traslado
            </Text>
          </View>
          {canCreateWarehouse && (
            <TouchableOpacity
              onPress={onOpenNewWarehouse}
              className="bg-white border border-blue-300 px-2.5 py-1 rounded-lg flex-row items-center"
            >
              <Plus size={12} color="#1D4ED8" />
              <Text className="text-blue-800 font-bold text-[11px] ml-1">
                Nueva Bodega
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {warehouses.length < 2 ? (
          <Text className="text-amber-800 text-xs bg-amber-50 border border-amber-200 p-2.5 rounded-lg">
            Solo hay {warehouses.length} bodega activa. Cree una segunda bodega para realizar traslados.
          </Text>
        ) : (
          <View className="gap-3 md:flex-row">
            <View className="flex-1">
              <SelectDropdown
                label="Bodega Origen"
                value={warehouseId || null}
                options={warehouseOptions}
                onSelect={onSelectSource}
                required
              />
            </View>
            <View className="flex-1">
              <SelectDropdown
                label="Bodega Destino"
                value={toWarehouseId || null}
                options={warehouseOptions}
                onSelect={onSelectDestination}
                required
              />
            </View>
          </View>
        )}
      </View>
    );
  }

  if (warehouses.length > 1) {
    return (
      <View className="mb-3">
        <SelectDropdown
          label="Bodega"
          value={warehouseId || null}
          options={warehouseOptions}
          onSelect={onSelectSource}
          required
        />
      </View>
    );
  }

  return null;
}
