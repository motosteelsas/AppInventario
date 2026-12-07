export type UserRole = "admin" | "supervisor" | "warehouse";

export type MovementType = "receipt" | "issue" | "adjustment_in" | "adjustment_out";

export type MovementStatus = "completed" | "cancelled";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          role: UserRole;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          role?: UserRole;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      warehouses: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
      };
      products: {
        Row: {
          id: string;
          name: string;
          variant: string | null;
          description: string | null;
          sale_price: number;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          variant?: string | null;
          description?: string | null;
          sale_price?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          variant?: string | null;
          description?: string | null;
          sale_price?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
      };
      inventory: {
        Row: {
          id: string;
          product_id: string;
          warehouse_id: string;
          quantity: number;
          average_cost: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          product_id: string;
          warehouse_id: string;
          quantity?: number;
          average_cost?: number;
          updated_at?: string;
        };
        Update: {
          id?: string;
          product_id?: string;
          warehouse_id?: string;
          quantity?: number;
          average_cost?: number;
          updated_at?: string;
        };
      };
      inventory_movements: {
        Row: {
          id: string;
          movement_number: number;
          movement_type: MovementType;
          warehouse_id: string;
          user_id: string;
          reference: string | null;
          notes: string | null;
          idempotency_key: string | null;
          status: MovementStatus;
          created_at: string;
        };
        Insert: {
          id?: string;
          movement_number?: number;
          movement_type: MovementType;
          warehouse_id: string;
          user_id: string;
          reference?: string | null;
          notes?: string | null;
          idempotency_key?: string | null;
          status?: MovementStatus;
          created_at?: string;
        };
        Update: {
          id?: string;
          movement_number?: number;
          movement_type?: MovementType;
          warehouse_id?: string;
          user_id?: string;
          reference?: string | null;
          notes?: string | null;
          idempotency_key?: string | null;
          status?: MovementStatus;
          created_at?: string;
        };
      };
      inventory_movement_items: {
        Row: {
          id: string;
          movement_id: string;
          product_id: string;
          quantity: number;
          unit_cost: number;
          total_cost: number;
        };
        Insert: {
          id?: string;
          movement_id: string;
          product_id: string;
          quantity: number;
          unit_cost: number;
          total_cost: number;
        };
        Update: {
          id?: string;
          movement_id?: string;
          product_id?: string;
          quantity?: number;
          unit_cost?: number;
          total_cost?: number;
        };
      };
      audit_logs: {
        Row: {
          id: string;
          user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string;
          old_values: Record<string, any> | null;
          new_values: Record<string, any> | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          action: string;
          entity_type: string;
          entity_id: string;
          old_values?: Record<string, any> | null;
          new_values?: Record<string, any> | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string;
          old_values?: Record<string, any> | null;
          new_values?: Record<string, any> | null;
          created_at?: string;
        };
      };
    };
    Functions: {
      create_product: {
        Args: {
          p_name: string;
          p_description?: string | null;
        };
        Returns: {
          id: string;
          name: string;
          description: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
      };
      update_product: {
        Args: {
          p_id: string;
          p_name: string;
          p_description?: string | null;
        };
        Returns: {
          id: string;
          name: string;
          description: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
      };
      delete_product: {
        Args: {
          p_id: string;
        };
        Returns: boolean;
      };
      create_inventory_movement: {
        Args: {
          p_movement_type: MovementType;
          p_warehouse_id: string;
          p_reference?: string | null;
          p_notes?: string | null;
          p_idempotency_key?: string | null;
          p_items: Array<{
            product_id: string;
            quantity: number;
            unit_cost?: number;
          }>;
        };
        Returns: {
          movement_id: string;
          movement_number: number;
        };
      };
      get_inventory: {
        Args: {
          p_warehouse_id?: string | null;
          p_search?: string | null;
        };
        Returns: Array<{
          product_id: string;
          product_name: string;
          product_description: string | null;
          warehouse_id: string;
          warehouse_name: string;
          quantity: number;
          average_cost: number;
          total_value: number;
          updated_at: string;
        }>;
      };
      get_inventory_summary: {
        Args: {
          p_warehouse_id?: string | null;
        };
        Returns: {
          total_products: number;
          total_units: number;
          total_value: number;
          recent_receipts_count: number;
          recent_issues_count: number;
        };
      };
      get_product_movements: {
        Args: {
          p_product_id: string;
        };
        Returns: Array<{
          movement_id: string;
          movement_number: number;
          movement_type: MovementType;
          created_at: string;
          user_name: string;
          reference: string | null;
          notes: string | null;
          quantity: number;
          unit_cost: number;
          total_cost: number;
        }>;
      };
      update_user_role: {
        Args: {
          p_user_id: string;
          p_new_role: UserRole;
        };
        Returns: boolean;
      };
      deactivate_user: {
        Args: {
          p_user_id: string;
        };
        Returns: boolean;
      };
    };
  };
}
