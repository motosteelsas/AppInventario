import { supabase } from "@/lib/supabase";
import { MovementType } from "@/types/database";
import { warehouseService } from "@/features/inventory/services/warehouseService";
import type {
  CancelMovementResult,
  CreateMovementPayload,
  FullMovementDetail,
  InventoryMovementListItem,
  MovementDetailItem,
  TransferInventoryPayload,
  TransferInventoryResult,
} from "@/features/inventory/types/inventory.types";

export * from "@/features/inventory/types/inventory.types";

function trimOrNull(value?: string): string | null {
  return value && value.trim() !== "" ? value.trim() : null;
}

export const inventoryService = {
  getDefaultWarehouse: warehouseService.getDefaultWarehouse,
  getActiveWarehouses: warehouseService.getActiveWarehouses,
  createWarehouse: warehouseService.createWarehouse,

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
      p_reference: trimOrNull(payload.reference),
      p_notes: trimOrNull(payload.notes),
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
      p_reference: trimOrNull(payload.reference),
      p_notes: trimOrNull(payload.notes),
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
      .select(
        `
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
      `
      )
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
  async getMovementDetail(
    movementId: string
  ): Promise<FullMovementDetail | null> {
    const { data, error } = await supabase
      .from("inventory_movements")
      .select(
        `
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
      `
      )
      .eq("id", movementId)
      .single();

    if (error || !data) {
      console.error("Error al obtener detalle del movimiento:", error);
      return null;
    }

    const items: MovementDetailItem[] = (
      data.inventory_movement_items || []
    ).map((it: any) => ({
      id: it.id,
      product_id: it.product_id,
      product_name: it.products?.name || "Producto",
      quantity: Number(it.quantity),
      unit_cost: Number(it.unit_cost),
      total_cost: Number(it.total_cost),
    }));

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
