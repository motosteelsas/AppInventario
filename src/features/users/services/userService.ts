import { supabase } from "@/lib/supabase";
import { UserRole } from "@/types/database";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/constants/config";
import { fetchWithTimeout } from "@/utils/fetchWithTimeout";

export interface UserItem {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AuditLogItem {
  id: string;
  user_id: string | null;
  user_name?: string;
  action: string;
  entity_type: string;
  entity_id: string;
  old_values: any;
  new_values: any;
  created_at: string;
}

export const userService = {
  // Consultar todos los usuarios
  async getUsers(): Promise<UserItem[]> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, is_active, created_at, updated_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error al obtener usuarios:", error);
      throw error;
    }
    return (data || []) as UserItem[];
  },

  // Consultar un usuario por id
  async getUserById(id: string): Promise<UserItem | null> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, is_active, created_at, updated_at")
      .eq("id", id)
      .single();

    if (error) {
      console.error("Error al obtener usuario:", error);
      throw error;
    }
    return data as UserItem;
  },

  // Crear usuario llamando a la Edge Function segura
  async createUser(params: {
    email: string;
    password: string;
    full_name: string;
    role: UserRole;
  }) {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;

    if (!token) {
      throw new Error("Tu sesión ha expirado. Inicia sesión nuevamente para crear usuarios.");
    }

    let response: Response;
    try {
      response = await fetchWithTimeout(`${SUPABASE_URL}/functions/v1/create-user`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(params),
      });
    } catch (networkErr: any) {
      const rawMsg = String(networkErr?.message || "");
      if (networkErr?.name === "AbortError") {
        throw new Error(
          "La solicitud tardó demasiado. Verifica tu conexión e intenta nuevamente."
        );
      }
      if (
        rawMsg.includes("Failed to fetch") ||
        rawMsg.includes("Network request failed") ||
        rawMsg.includes("Load failed")
      ) {
        throw new Error(
          "No se pudo conectar con el servicio de creación de usuarios. Verifica tu conexión y que la Edge Function 'create-user' esté desplegada en Supabase."
        );
      }
      throw new Error(rawMsg || "Error de red al intentar crear el usuario.");
    }

    let result: any = {};
    try {
      result = await response.json();
    } catch {
      result = {};
    }

    if (!response.ok) {
      if (response.status === 404 || result?.code === "NOT_FOUND") {
        throw new Error(
          "La función 'create-user' no está desplegada en Supabase. Despliega la Edge Function para habilitar la creación de usuarios."
        );
      }
      throw new Error(result?.error || result?.message || "Error al crear usuario.");
    }
    return result;
  },

  // Actualizar rol de usuario (Admin: todos; Supervisor: solo supervisor o warehouse)
  async updateUserRole(userId: string, newRole: UserRole): Promise<boolean> {
    const { data, error } = await supabase.rpc("update_user_role", {
      p_user_id: userId,
      p_new_role: newRole,
    });

    if (error) {
      console.error("Error al actualizar rol:", error);
      throw error;
    }
    return !!data;
  },

  // Desactivar usuario (exclusivo Admin)
  async deactivateUser(userId: string): Promise<boolean> {
    const { data, error } = await supabase.rpc("deactivate_user", {
      p_user_id: userId,
    });

    if (error) {
      console.error("Error al desactivar usuario:", error);
      throw error;
    }
    return !!data;
  },

  // Reactivar usuario desactivado (exclusivo Admin)
  async reactivateUser(userId: string): Promise<boolean> {
    const { data, error } = await supabase.rpc("reactivate_user", {
      p_user_id: userId,
    });

    if (error) {
      console.error("Error al reactivar usuario:", error);
      throw error;
    }
    return !!data;
  },

  // Consultar logs de auditoría (Admin y Supervisor) con paginación real
  async getAuditLogs(options?: { limit?: number; offset?: number }): Promise<AuditLogItem[]> {
    let query = supabase
      .from("audit_logs")
      .select(`
        id,
        user_id,
        action,
        entity_type,
        entity_id,
        old_values,
        new_values,
        created_at,
        profiles:user_id (full_name)
      `)
      .order("created_at", { ascending: false });

    if (typeof options?.limit === "number") {
      const offset = Math.max(options.offset ?? 0, 0);
      query = query.range(offset, offset + Math.max(options.limit, 1) - 1);
    } else {
      query = query.limit(100);
    }

    const { data, error } = await query;

    if (error) {
      console.error("Error al obtener logs de auditoría:", error);
      throw error;
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      user_id: row.user_id,
      user_name: row.profiles?.full_name || "Sistema / Desconocido",
      action: row.action,
      entity_type: row.entity_type,
      entity_id: row.entity_id,
      old_values: row.old_values,
      new_values: row.new_values,
      created_at: row.created_at,
    }));
  },

  // Consultar movimientos realizados por un usuario (acotado para evitar cargas ilimitadas)
  async getUserMovements(userId: string, options?: { limit?: number }) {
    const limit = Math.max(options?.limit ?? 100, 1);
    const { data, error } = await supabase
      .from("inventory_movements")
      .select("id, movement_number, movement_type, status, created_at, reference, notes")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(limit);

    if (error) {
      console.error("Error al obtener movimientos del usuario:", error);
      throw error;
    }
    return data || [];
  },
};
