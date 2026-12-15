import { supabase } from "@/lib/supabase";
import { UserRole } from "@/types/database";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "@/constants/config";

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

    const response = await fetch(`${SUPABASE_URL}/functions/v1/create-user`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || "Error al crear usuario.");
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

  // Desactivar usuario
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

  // Consultar movimientos realizados por un usuario
  async getUserMovements(userId: string) {
    const { data, error } = await supabase
      .from("inventory_movements")
      .select("id, movement_number, movement_type, status, created_at, reference, notes")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error al obtener movimientos del usuario:", error);
      throw error;
    }
    return data || [];
  },
};
