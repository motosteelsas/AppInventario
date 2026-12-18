import { supabase } from "@/lib/supabase";
import {
  ReturnCondition,
  ReturnOwner,
  ReturnPlatform,
  ReturnStatus,
} from "@/types/database";

export const RETURN_OWNERS: ReturnOwner[] = ["MotoSteel", "Jhon"];

export const RETURN_PLATFORMS: ReturnPlatform[] = [
  "Mercado Libre",
  "Dropi / Contraentrega",
  "Tienda Web / Shopify",
  "WhatsApp / Venta Directa",
];

export interface ReturnItemPayload {
  product_id: string;
  quantity: number;
}

export interface CreateReturnPayload {
  owner: ReturnOwner;
  platform: ReturnPlatform;
  warehouse_id: string;
  condition: ReturnCondition;
  restock: boolean;
  reason?: string;
  notes?: string;
  items: ReturnItemPayload[];
}

export interface ReturnItemDetail {
  id: string;
  product_id: string;
  product_name: string;
  product_variant: string | null;
  quantity: number;
}

export interface ReturnRecord {
  id: string;
  return_number: number;
  owner: ReturnOwner;
  platform: ReturnPlatform;
  status: ReturnStatus;
  condition: ReturnCondition;
  restocked: boolean;
  movement_id: string | null;
  warehouse_id: string;
  warehouse_name: string;
  user_id: string;
  user_name: string;
  user_email?: string;
  reason: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  total_units: number;
  items: ReturnItemDetail[];
}

const mapReturnRow = (row: any): ReturnRecord => {
  const rawItems = row.return_items || [];
  const items: ReturnItemDetail[] = rawItems.map((it: any) => ({
    id: it.id,
    product_id: it.product_id,
    product_name: it.products?.name || "Producto",
    product_variant: it.products?.variant || null,
    quantity: Number(it.quantity || 0),
  }));

  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);

  return {
    id: row.id,
    return_number: Number(row.return_number),
    owner: row.owner as ReturnOwner,
    platform: row.platform as ReturnPlatform,
    status: row.status as ReturnStatus,
    condition: row.condition as ReturnCondition,
    restocked: Boolean(row.restocked),
    movement_id: row.movement_id || null,
    warehouse_id: row.warehouse_id,
    warehouse_name: row.warehouses?.name || "Bodega Principal",
    user_id: row.user_id,
    user_name: row.profiles?.full_name || "Usuario",
    user_email: row.profiles?.email,
    reason: row.reason || null,
    notes: row.notes || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    total_units: totalUnits,
    items,
  };
};

const mapReturnRpcRow = (row: any): ReturnRecord => {
  const items: ReturnItemDetail[] = (Array.isArray(row.items) ? row.items : []).map(
    (it: any) => ({
      id: it.id,
      product_id: it.product_id,
      product_name: it.product_name || "Producto",
      product_variant: it.product_variant || null,
      quantity: Number(it.quantity),
    })
  );
  const totalUnits = items.reduce((sum, it) => sum + it.quantity, 0);

  return {
    id: row.id,
    return_number: Number(row.return_number),
    owner: row.owner as ReturnOwner,
    platform: row.platform as ReturnPlatform,
    status: row.status as ReturnStatus,
    condition: row.condition as ReturnCondition,
    restocked: Boolean(row.restocked),
    movement_id: row.movement_id || null,
    warehouse_id: row.warehouse_id,
    warehouse_name: row.warehouse_name || "Bodega Principal",
    user_id: row.user_id,
    user_name: row.user_name || "Usuario",
    reason: row.reason || null,
    notes: row.notes || null,
    created_at: row.created_at,
    updated_at: row.updated_at,
    total_units: totalUnits,
    items,
  };
};

const formatReturnError = (error: any, fallbackMessage: string): Error => {
  const msg = String(error?.message || "");
  if (error?.code === "42501" || /permission denied/i.test(msg)) {
    return new Error(
      "Permiso denegado para la tabla de devoluciones. Verifica los permisos del usuario en la base de datos."
    );
  }
  return error instanceof Error ? error : new Error(msg || fallbackMessage);
};

async function fetchReturnsLegacy(filters?: {
  owner?: ReturnOwner | "all";
  platform?: ReturnPlatform | "all";
  status?: ReturnStatus | "all";
  search?: string;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}): Promise<ReturnRecord[]> {
  let query = supabase
    .from("returns")
    .select(`
      id,
      return_number,
      owner,
      platform,
      status,
      condition,
      restocked,
      movement_id,
      warehouse_id,
      user_id,
      reason,
      notes,
      created_at,
      updated_at,
      warehouses:warehouse_id (name),
      profiles:user_id (full_name),
      return_items (
        id,
        product_id,
        quantity,
        products:product_id (name, variant)
      )
    `)
    .order("created_at", { ascending: false });

  if (filters?.owner && filters.owner !== "all") {
    query = query.eq("owner", filters.owner);
  }
  if (filters?.platform && filters.platform !== "all") {
    query = query.eq("platform", filters.platform);
  }
  if (filters?.status && filters.status !== "all") {
    query = query.eq("status", filters.status);
  }
  if (filters?.startDate) {
    query = query.gte("created_at", filters.startDate);
  }
  if (filters?.endDate) {
    query = query.lte("created_at", filters.endDate);
  }

  const term = filters?.search?.trim().toLowerCase();
  if (!term && typeof filters?.limit === "number") {
    const offset = Math.max(filters.offset ?? 0, 0);
    query = query.range(offset, offset + Math.max(filters.limit, 1) - 1);
  }

  const { data, error } = await query;
  if (error) {
    const translated = formatReturnError(error, "Error al consultar las devoluciones.");
    console.error("Error al consultar devoluciones:", translated.message);
    throw translated;
  }

  const mapped = (data || []).map(mapReturnRow);
  if (!term) return mapped;

  return mapped.filter((ret) => {
    const matchesProduct = ret.items.some(
      (it) =>
        it.product_name.toLowerCase().includes(term) ||
        (it.product_variant || "").toLowerCase().includes(term)
    );
    return (
      matchesProduct ||
      `#dev-${ret.return_number}`.includes(term) ||
      ret.platform.toLowerCase().includes(term) ||
      ret.owner.toLowerCase().includes(term) ||
      (ret.reason || "").toLowerCase().includes(term)
    );
  });
}

export const returnService = {
  /** Consulta listado de devoluciones paginado y filtrado en servidor vía RPC get_returns. */
  async getReturns(filters?: {
    owner?: ReturnOwner | "all";
    platform?: ReturnPlatform | "all";
    status?: ReturnStatus | "all";
    search?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }): Promise<ReturnRecord[]> {
    const cleanSearch =
      filters?.search && filters.search.trim() !== ""
        ? filters.search.trim()
        : null;

    const { data, error } = await supabase.rpc("get_returns", {
      p_owner: filters?.owner && filters.owner !== "all" ? filters.owner : null,
      p_platform:
        filters?.platform && filters.platform !== "all" ? filters.platform : null,
      p_status:
        filters?.status && filters.status !== "all" ? filters.status : null,
      p_search: cleanSearch,
      p_start_date: filters?.startDate ?? null,
      p_end_date: filters?.endDate ?? null,
      p_limit: filters?.limit ?? 25,
      p_offset: Math.max(filters?.offset ?? 0, 0),
    });

    if (error) {
      if (error.code === "PGRST202") {
        return fetchReturnsLegacy(filters);
      }
      const translated = formatReturnError(error, "Error al consultar las devoluciones.");
      console.error("Error al consultar devoluciones:", translated.message);
      throw translated;
    }

    return (data || []).map(mapReturnRpcRow);
  },

  /** Obtiene el detalle completo de una devolución por ID. */
  async getReturnDetail(id: string): Promise<ReturnRecord | null> {
    const { data, error } = await supabase
      .from("returns")
      .select(`
        id,
        return_number,
        owner,
        platform,
        status,
        condition,
        restocked,
        movement_id,
        warehouse_id,
        user_id,
        reason,
        notes,
        created_at,
        updated_at,
        warehouses:warehouse_id (name),
        profiles:user_id (full_name, email),
        return_items (
          id,
          product_id,
          quantity,
          products:product_id (name, variant)
        )
      `)
      .eq("id", id)
      .single();

    if (error) {
      const translated = formatReturnError(
        error,
        "Error al obtener el detalle de la devolución."
      );
      console.error("Error al obtener detalle de devolución:", translated.message);
      throw translated;
    }

    return data ? mapReturnRow(data) : null;
  },

  /** Registra una devolución transaccional mediante RPC. */
  async createReturn(payload: CreateReturnPayload) {
    const { data, error } = await supabase.rpc("create_return", {
      p_owner: payload.owner,
      p_platform: payload.platform,
      p_warehouse_id: payload.warehouse_id,
      p_condition: payload.condition,
      p_restock: payload.owner === "MotoSteel" ? payload.restock : false,
      p_reason: payload.reason?.trim() ? payload.reason.trim() : null,
      p_notes: payload.notes?.trim() ? payload.notes.trim() : null,
      p_items: payload.items,
    });

    if (error) {
      const translated = formatReturnError(error, "Error al registrar la devolución.");
      console.error("Error al registrar devolución:", translated.message);
      throw translated;
    }

    return data as {
      return_id: string;
      return_number: number;
      status: ReturnStatus;
      movement_id: string | null;
    };
  },

  /** Actualiza el estado de seguimiento de una devolución mediante RPC. */
  async updateReturnStatus(returnId: string, newStatus: ReturnStatus, notes?: string) {
    const { data, error } = await supabase.rpc("update_return_status", {
      p_return_id: returnId,
      p_new_status: newStatus,
      p_notes: notes?.trim() ? notes.trim() : null,
    });

    if (error) {
      const translated = formatReturnError(
        error,
        "Error al actualizar el estado de la devolución."
      );
      console.error("Error al actualizar estado de devolución:", translated.message);
      throw translated;
    }

    return data as boolean;
  },
};
