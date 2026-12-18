import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { router } from "expo-router";
import {
  AlertTriangle,
  Edit3,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react-native";
import { ProductDetail } from "@/features/products/services/productService";

interface ProductDetailActionsBarProps {
  product: ProductDetail;
  canEdit: boolean;
  canDelete: boolean;
  isDeleting: boolean;
  isRestoring: boolean;
  confirmingDelete: boolean;
  onRequestDelete: () => void;
  onCancelDelete: () => void;
  onConfirmDelete: () => void;
  onRestore: () => void;
}

/** Action buttons and inline soft-delete confirmation box for a product detail screen. */
export function ProductDetailActionsBar({
  product,
  canEdit,
  canDelete,
  isDeleting,
  isRestoring,
  confirmingDelete,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onRestore,
}: ProductDetailActionsBarProps) {
  return (
    <>
      <View className="flex-row items-center flex-wrap gap-3 mb-6">
        {product.is_active && canEdit && (
          <TouchableOpacity
            onPress={() =>
              router.push({
                pathname: "/products/new",
                params: { name: product.name, withVariants: "1" },
              })
            }
            className="flex-1 min-w-[140px] bg-brand-gold py-3 rounded-xl flex-row items-center justify-center shadow-sm cursor-pointer"
          >
            <Plus size={16} color="#111111" />
            <Text className="text-brand-black font-black text-xs ml-1.5">
              Agregar Variación
            </Text>
          </TouchableOpacity>
        )}

        {product.is_active && canEdit && (
          <TouchableOpacity
            onPress={() => router.push(`/products/${product.id}/edit`)}
            className="flex-1 min-w-[140px] bg-brand-black py-3 rounded-xl flex-row items-center justify-center shadow-sm cursor-pointer"
          >
            <Edit3 size={16} color="#FFFFFF" />
            <Text className="text-white font-bold text-xs ml-2">
              Editar Producto
            </Text>
          </TouchableOpacity>
        )}

        {product.is_active && canDelete && (
          <TouchableOpacity
            onPress={onRequestDelete}
            disabled={isDeleting}
            className="flex-1 min-w-[140px] bg-red-50 border border-red-200 py-3 rounded-xl flex-row items-center justify-center cursor-pointer"
          >
            {isDeleting ? (
              <ActivityIndicator color="#DC2626" size="small" />
            ) : (
              <>
                <Trash2 size={16} color="#DC2626" />
                <Text className="text-red-600 font-bold text-xs ml-2">
                  Eliminar Lógicamente
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {!product.is_active && canEdit && (
          <TouchableOpacity
            onPress={onRestore}
            disabled={isRestoring}
            className="flex-1 min-w-[140px] bg-emerald-600 py-3 rounded-xl flex-row items-center justify-center shadow-sm cursor-pointer"
          >
            {isRestoring ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <>
                <RotateCcw size={16} color="#FFFFFF" />
                <Text className="text-white font-bold text-xs ml-2">
                  Restaurar Producto
                </Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </View>

      {confirmingDelete && (
        <View className="bg-red-50 border border-red-200 p-4 rounded-2xl mb-6">
          <View className="flex-row items-start mb-3">
            <AlertTriangle size={18} color="#DC2626" />
            <View className="flex-1 ml-2.5">
              <Text className="text-red-900 font-black text-sm">
                Confirmar Eliminación Lógica
              </Text>
              <Text className="text-red-800 text-xs mt-1">
                ¿Seguro que desea eliminar "{product.name}
                {product.variant ? ` (${product.variant})` : ""}"? Dejará de
                aparecer en el catálogo pero conservará su historial intacto.
              </Text>
            </View>
          </View>
          <View className="flex-row gap-2 justify-end">
            <TouchableOpacity
              onPress={onCancelDelete}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl bg-white border border-gray-200 cursor-pointer"
            >
              <Text className="text-brand-black font-semibold text-xs">
                Cancelar
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onConfirmDelete}
              disabled={isDeleting}
              className="px-4 py-2 rounded-xl bg-red-600 cursor-pointer"
            >
              <Text className="text-white font-bold text-xs">
                {isDeleting ? "Eliminando..." : "Sí, Eliminar"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </>
  );
}
