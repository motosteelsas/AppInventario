export type UserRole = "admin" | "supervisor" | "warehouse";

export type MovementType = "receipt" | "issue" | "adjustment_in" | "adjustment_out";

export type MovementStatus = "completed" | "cancelled";

export type ReturnOwner = "MotoSteel" | "Jhon";

export type ReturnPlatform =
  | "Mercado Libre"
  | "Dropi / Contraentrega"
  | "Tienda Web / Shopify"
  | "WhatsApp / Venta Directa";

export type ReturnStatus =
  | "pending"
  | "restocked"
  | "delivered_to_owner"
  | "damaged";

export type ReturnCondition = "good" | "damaged" | "incomplete";

export type Database = {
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
        Relationships: [];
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
        Relationships: [];
      };
      products: {
        Row: {
          id: string;
          name: string;
          variant: string | null;
          brand: string | null;
          motorcycle_reference: string | null;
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
          brand?: string | null;
          motorcycle_reference?: string | null;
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
          brand?: string | null;
          motorcycle_reference?: string | null;
          description?: string | null;
          sale_price?: number;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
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
        Relationships: [];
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
          cancelled_by: string | null;
          cancelled_at: string | null;
          cancellation_reason: string | null;
          related_movement_id: string | null;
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
          cancelled_by?: string | null;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          related_movement_id?: string | null;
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
          cancelled_by?: string | null;
          cancelled_at?: string | null;
          cancellation_reason?: string | null;
          related_movement_id?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "inventory_movements_warehouse_id_fkey";
            columns: ["warehouse_id"];
            isOneToOne: false;
            referencedRelation: "warehouses";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_movements_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_movements_cancelled_by_fkey";
            columns: ["cancelled_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          }
        ];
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
        Relationships: [
          {
            foreignKeyName: "inventory_movement_items_movement_id_fkey";
            columns: ["movement_id"];
            isOneToOne: false;
            referencedRelation: "inventory_movements";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "inventory_movement_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          }
        ];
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
        Relationships: [];
      };
      returns: {
        Row: {
          id: string;
          return_number: number;
          owner: ReturnOwner;
          platform: ReturnPlatform;
          status: ReturnStatus;
          condition: ReturnCondition;
          restocked: boolean;
          movement_id: string | null;
          warehouse_id: string;
          user_id: string;
          reason: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          return_number?: number;
          owner: ReturnOwner;
          platform: ReturnPlatform;
          status?: ReturnStatus;
          condition?: ReturnCondition;
          restocked?: boolean;
          movement_id?: string | null;
          warehouse_id: string;
          user_id: string;
          reason?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          owner?: ReturnOwner;
          platform?: ReturnPlatform;
          status?: ReturnStatus;
          condition?: ReturnCondition;
          restocked?: boolean;
          movement_id?: string | null;
          reason?: string | null;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      return_items: {
        Row: {
          id: string;
          return_id: string;
          product_id: string;
          quantity: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          return_id: string;
          product_id: string;
          quantity: number;
          created_at?: string;
        };
        Update: {
          quantity?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      create_product: {
        Args: {
          p_name: string;
          p_description?: string | null;
          p_sale_price?: number;
          p_initial_cost?: number;
          p_initial_quantity?: number;
          p_variant?: string | null;
          p_brand?: string | null;
          p_motorcycle_reference?: string | null;
        };
        Returns: Database["public"]["Tables"]["products"]["Row"];
      };
      create_product_with_variants: {
        Args: {
          p_name: string;
          p_variants: Array<{
            variant: string;
            initial_cost: number;
            sale_price: number;
            initial_quantity: number;
          }>;
          p_brand?: string | null;
          p_motorcycle_reference?: string | null;
        };
        Returns: Array<Database["public"]["Tables"]["products"]["Row"]>;
      };
      update_product: {
        Args: {
          p_id: string;
          p_name: string;
          p_description?: string | null;
          p_sale_price?: number;
          p_variant?: string | null;
          p_brand?: string | null;
          p_motorcycle_reference?: string | null;
        };
        Returns: Database["public"]["Tables"]["products"]["Row"];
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
          p_limit?: number | null;
          p_offset?: number;
          p_brand?: string | null;
          p_motorcycle_reference?: string | null;
          p_variant_mode?: string;
          p_sort_by?: string;
        };
        Returns: Array<{
          product_id: string;
          product_name: string;
          product_variant: string | null;
          product_brand: string | null;
          motorcycle_reference: string | null;
          product_description: string | null;
          sale_price: number;
          warehouse_id: string;
          warehouse_name: string;
          quantity: number;
          average_cost: number;
          total_value: number;
          updated_at: string;
        }>;
      };
      cancel_inventory_movement: {
        Args: {
          p_movement_id: string;
          p_reason: string;
        };
        Returns: {
          cancelled_movement_id: string;
          cancelled_movement_number: number;
          reversal_movement_id: string;
          reversal_movement_number: number;
          status: string;
        };
      };
      transfer_inventory: {
        Args: {
          p_from_warehouse_id: string;
          p_to_warehouse_id: string;
          p_reference?: string | null;
          p_notes?: string | null;
          p_idempotency_key?: string | null;
          p_items?: Array<{
            product_id: string;
            quantity: number;
          }>;
        };
        Returns: {
          out_movement_id: string;
          out_movement_number: number;
          in_movement_id: string;
          in_movement_number?: number;
          is_duplicate: boolean;
        };
      };
      create_warehouse: {
        Args: {
          p_name: string;
          p_description?: string | null;
        };
        Returns: Database["public"]["Tables"]["warehouses"]["Row"];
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
      reactivate_user: {
        Args: {
          p_user_id: string;
        };
        Returns: boolean;
      };
      get_inactive_products: {
        Args: {
          p_search?: string | null;
          p_limit?: number | null;
          p_offset?: number;
        };
        Returns: Array<{
          id: string;
          name: string;
          variant: string | null;
          brand: string | null;
          motorcycle_reference: string | null;
          description: string | null;
          sale_price: number;
          updated_at: string;
        }>;
      };
      restore_product: {
        Args: {
          p_id: string;
        };
        Returns: boolean;
      };
      get_returns: {
        Args: {
          p_owner?: string | null;
          p_platform?: string | null;
          p_status?: string | null;
          p_search?: string | null;
          p_start_date?: string | null;
          p_end_date?: string | null;
          p_limit?: number | null;
          p_offset?: number;
        };
        Returns: Array<{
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
          reason: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
          items: Array<{
            id: string;
            product_id: string;
            product_name: string;
            product_variant: string | null;
            quantity: number;
          }>;
        }>;
      };
      create_return: {
        Args: {
          p_owner: ReturnOwner;
          p_platform: ReturnPlatform;
          p_warehouse_id: string;
          p_condition?: ReturnCondition;
          p_restock?: boolean;
          p_reason?: string | null;
          p_notes?: string | null;
          p_items?: Array<{
            product_id: string;
            quantity: number;
          }>;
        };
        Returns: {
          return_id: string;
          return_number: number;
          status: ReturnStatus;
          movement_id: string | null;
        };
      };
      update_return_status: {
        Args: {
          p_return_id: string;
          p_new_status: ReturnStatus;
          p_notes?: string | null;
        };
        Returns: boolean;
      };
    };
  };
}
