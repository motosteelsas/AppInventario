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
