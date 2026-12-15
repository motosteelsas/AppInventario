import { supabase } from "@/lib/supabase";
import { MovementType } from "@/types/database";

export interface MovementItemPayload {
  product_id: string;
  quantity: number;
  unit_cost?: number;
}

export interface CreateMovementPayload {
  movement_type: MovementType;
  warehouse_id: string;
  reference?: string;
  notes?: string;
  idempotency_key?: string;
  items: MovementItemPayload[];
}

export interface InventoryMovementListItem {
  id: string;
  movement_number: number;
  movement_type: MovementType;
  warehouse_id: string;
  warehouse_name: string;
  user_id: string;
  user_name: string;
  reference: string | null;
  notes: string | null;
  status: string;
  created_at: string;
  total_items: number;
  total_movement_cost: number;
}

export interface MovementDetailItem {
  id: string;
  product_id: string;
  product_name: string;
  quantity: number;
  unit_cost: number;
  total_cost: number;
}

export interface WarehouseItem {
  id: string;
  name: string;
  description: string | null;
  is_active: boolean;
}

export interface TransferItemPayload {
  product_id: string;
  quantity: number;
}

export interface TransferInventoryPayload {
  from_warehouse_id: string;
  to_warehouse_id: string;
  reference?: string;
  notes?: string;
  idempotency_key?: string;
  items: TransferItemPayload[];
}

export interface CancelMovementResult {
  cancelled_movement_id: string;
  cancelled_movement_number: number;
  reversal_movement_id: string;
  reversal_movement_number: number;
  status: string;
}

export interface TransferInventoryResult {
  out_movement_id: string;
  out_movement_number: number;
  in_movement_id: string;
  in_movement_number?: number;
  is_duplicate: boolean;
}

export interface FullMovementDetail {
  id: string;
  movement_number: number;
  movement_type: MovementType;
  warehouse_id: string;
  warehouse_name: string;
  user_id: string;
  user_name: string;
  user_email: string;
  reference: string | null;
  notes: string | null;
  status: string;
  cancelled_by?: string | null;
  cancelled_by_name?: string | null;
  cancelled_at?: string | null;
  cancellation_reason?: string | null;
  related_movement_id?: string | null;
  created_at: string;
  items: MovementDetailItem[];
}

export const inventoryService = {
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
  async createWarehouse(name: string, description?: string): Promise<WarehouseItem> {
    const { data, error } = await supabase.rpc("create_warehouse", {
      p_name: name.trim(),
      p_description: description && description.trim() !== "" ? description.trim() : null,
    });

    if (error) {
      console.error("Error al crear bodega:", error);
      throw error;
    }
    return data as WarehouseItem;
  },

  // Anular un movimiento mediante contramovimiento atómico (solo Admin)
  async cancelInventoryMovement(
    movementId: string,
    reason: string
  ): Promise<CancelMovementResult> {
    const { data, error } = await supabase.rpc("cancel_inventory_movement", {
      p_movement_id: movementId,
      p_reason: reason.trim(),
    });

    if (error) {
      console.error("Error al anular movimiento de inventario:", error);
      throw error;
    }
    return data as CancelMovementResult;
  },

  // Trasladar inventario de forma atómica entre dos bodegas
  async transferInventory(
    payload: TransferInventoryPayload
  ): Promise<TransferInventoryResult> {
    const { data, error } = await supabase.rpc("transfer_inventory", {
      p_from_warehouse_id: payload.from_warehouse_id,
      p_to_warehouse_id: payload.to_warehouse_id,
      p_reference:
        payload.reference && payload.reference.trim() !== "" ? payload.reference.trim() : null,
      p_notes: payload.notes && payload.notes.trim() !== "" ? payload.notes.trim() : null,
      p_idempotency_key: payload.idempotency_key || null,
      p_items: payload.items,
    });

    if (error) {
      console.error("Error al trasladar inventario entre bodegas:", error);
      throw error;
    }
    return data as TransferInventoryResult;
  },

  // Registrar un movimiento de inventario transaccional mediante RPC
  async createInventoryMovement(payload: CreateMovementPayload) {
    const { data, error } = await supabase.rpc("create_inventory_movement", {
      p_movement_type: payload.movement_type,
      p_warehouse_id: payload.warehouse_id,
      p_reference: payload.reference && payload.reference.trim() !== "" ? payload.reference.trim() : null,
      p_notes: payload.notes && payload.notes.trim() !== "" ? payload.notes.trim() : null,
      p_idempotency_key: payload.idempotency_key || null,
      p_items: payload.items,
    });

    if (error) {
      console.error("Error al crear movimiento de inventario:", error);
      throw error;
    }
    return data;
  },

  // Consultar historial de movimientos con filtros opcionales y paginación real
  async getMovements(filters?: {
    type?: MovementType | "all";
    userId?: string;
    warehouseId?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<InventoryMovementListItem[]> {
    let query = supabase
      .from("inventory_movements")
      .select(`
        id,
        movement_number,
        movement_type,
        warehouse_id,
        user_id,
        reference,
        notes,
        status,
        created_at,
        warehouses:warehouse_id (name),
        profiles:user_id (full_name),
        inventory_movement_items (id, total_cost)
      `)
      .order("created_at", { ascending: false });

    if (filters?.type && filters.type !== "all") {
      query = query.eq("movement_type", filters.type);
    }

    if (filters?.userId) {
      query = query.eq("user_id", filters.userId);
    }

    if (filters?.warehouseId) {
      query = query.eq("warehouse_id", filters.warehouseId);
    }

    if (filters?.startDate) {
      query = query.gte("created_at", filters.startDate);
    }

    if (filters?.endDate) {
      query = query.lte("created_at", filters.endDate);
    }

    if (typeof filters?.limit === "number") {
      const offset = Math.max(filters.offset ?? 0, 0);
      query = query.range(offset, offset + Math.max(filters.limit, 1) - 1);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error al consultar movimientos:", error);
      throw error;
    }

    return (data || []).map((row: any) => {
      const items = row.inventory_movement_items || [];
      const totalCost = items.reduce(
        (sum: number, it: any) => sum + Number(it.total_cost || 0),
        0
      );
      return {
        id: row.id,
        movement_number: Number(row.movement_number),
        movement_type: row.movement_type as MovementType,
        warehouse_id: row.warehouse_id,
        warehouse_name: row.warehouses?.name || "Bodega",
        user_id: row.user_id,
        user_name: row.profiles?.full_name || "Usuario",
        reference: row.reference,
        notes: row.notes,
        status: row.status,
        created_at: row.created_at,
        total_items: items.length,
        total_movement_cost: totalCost,
      };
    });
  },

  // Consultar detalle completo de un movimiento
  async getMovementDetail(movementId: string): Promise<FullMovementDetail | null> {
    const { data, error } = await supabase
      .from("inventory_movements")
      .select(`
        id,
        movement_number,
        movement_type,
        warehouse_id,
        user_id,
        reference,
        notes,
        status,
        cancelled_by,
        cancelled_at,
        cancellation_reason,
        related_movement_id,
        created_at,
        warehouses:warehouse_id (name),
        profiles:user_id (full_name, email),
        canceller:cancelled_by (full_name),
        inventory_movement_items (
          id,
          product_id,
          quantity,
          unit_cost,
          total_cost,
          products:product_id (name)
        )
      `)
      .eq("id", movementId)
      .single();

    if (error || !data) {
      console.error("Error al obtener detalle del movimiento:", error);
      return null;
    }

    const items: MovementDetailItem[] = (data.inventory_movement_items || []).map(
      (it: any) => ({
        id: it.id,
        product_id: it.product_id,
        product_name: it.products?.name || "Producto",
        quantity: Number(it.quantity),
        unit_cost: Number(it.unit_cost),
        total_cost: Number(it.total_cost),
      })
    );

    return {
      id: data.id,
      movement_number: Number(data.movement_number),
      movement_type: data.movement_type as MovementType,
      warehouse_id: data.warehouse_id,
      warehouse_name: (data.warehouses as any)?.name || "Bodega Principal",
      user_id: data.user_id,
      user_name: (data.profiles as any)?.full_name || "Usuario",
      user_email: (data.profiles as any)?.email || "",
      reference: data.reference,
      notes: data.notes,
      status: data.status,
      cancelled_by: data.cancelled_by ?? null,
      cancelled_by_name: (data.canceller as any)?.full_name ?? null,
      cancelled_at: data.cancelled_at ?? null,
      cancellation_reason: data.cancellation_reason ?? null,
      related_movement_id: data.related_movement_id ?? null,
      created_at: data.created_at,
      items,
    };
  },
};
