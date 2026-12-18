import { supabase } from "@/lib/supabase";
import { WarehouseItem } from "@/features/inventory/types/inventory.types";

/** Warehouse lookup and creation RPC helpers. */
export const warehouseService = {
  // Obtener la bodega activa por defecto (inicialmente Bodega Principal)
  async getDefaultWarehouse() {
    const { data, error } = await supabase
      .from("warehouses")
      .select("id, name, description, is_active")
      .eq("is_active", true)
      .order("created_at", { ascending: true })
      .limit(1)
      .single();

    if (error) {
      console.error("Error al obtener bodega por defecto:", error);
      throw error;
    }
    return data;
  },

  // Listar todas las bodegas activas para traslados y filtros multi-bodega
  async getActiveWarehouses(): Promise<WarehouseItem[]> {
    const { data, error } = await supabase
      .from("warehouses")
      .select("id, name, description, is_active")
      .eq("is_active", true)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Error al listar bodegas activas:", error);
      throw error;
    }
    return (data || []) as WarehouseItem[];
  },

  // Crear una nueva bodega (solo Admin mediante RPC segura)
  async createWarehouse(
    name: string,
    description?: string
  ): Promise<WarehouseItem> {
    const { data, error } = await supabase.rpc("create_warehouse", {
      p_name: name.trim(),
      p_description:
        description && description.trim() !== "" ? description.trim() : null,
    });

    if (error) {
      console.error("Error al crear bodega:", error);
      throw error;
    }
    return data as WarehouseItem;
  },
};
