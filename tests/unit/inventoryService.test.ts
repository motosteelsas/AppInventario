jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: jest.fn(),
    from: jest.fn(),
  },
}));

import { supabase } from "@/lib/supabase";
import { inventoryService } from "@/features/inventory/services/inventoryService";

describe("inventoryService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("registra un movimiento transaccional limpiando reference/notes y pasando idempotency_key", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: { movement_id: "mov-1", movement_number: 12 },
      error: null,
    });

    const result = await inventoryService.createInventoryMovement({
      movement_type: "receipt",
      warehouse_id: "wh-1",
      reference: "  FAC-001  ",
      notes: "  Compra proveedor  ",
      idempotency_key: "idem-123",
      items: [{ product_id: "p-1", quantity: 5, unit_cost: 25000 }],
    });

    expect(supabase.rpc).toHaveBeenCalledWith("create_inventory_movement", {
      p_movement_type: "receipt",
      p_warehouse_id: "wh-1",
      p_reference: "FAC-001",
      p_notes: "Compra proveedor",
      p_idempotency_key: "idem-123",
      p_items: [{ product_id: "p-1", quantity: 5, unit_cost: 25000 }],
    });
    expect(result).toEqual({ movement_id: "mov-1", movement_number: 12 });
  });

  it("calcula total_items y total_movement_cost al mapear el historial de movimientos", async () => {
    const rawRows = [
      {
        id: "mov-1",
        movement_number: "7",
        movement_type: "receipt",
        warehouse_id: "wh-1",
        user_id: "u-1",
        reference: "FAC-10",
        notes: "Ingreso",
        status: "completed",
        created_at: "2026-12-05T15:00:00Z",
        warehouses: { name: "Bodega Principal" },
        profiles: { full_name: "Carlos Admin" },
        inventory_movement_items: [
          { id: "i-1", total_cost: "100000" },
          { id: "i-2", total_cost: "55000.50" },
        ],
      },
    ];

    const eqMock = jest.fn().mockResolvedValueOnce({ data: rawRows, error: null });
    const orderMock = jest.fn().mockReturnValueOnce({ eq: eqMock });
    const selectMock = jest.fn().mockReturnValueOnce({ order: orderMock });
    (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

    const list = await inventoryService.getMovements({ type: "receipt" });

    expect(eqMock).toHaveBeenCalledWith("movement_type", "receipt");
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: "mov-1",
      movement_number: 7,
      warehouse_name: "Bodega Principal",
      user_name: "Carlos Admin",
      total_items: 2,
      total_movement_cost: 155000.5,
    });
  });

  it("retorna null si getMovementDetail recibe un error", async () => {
    const singleMock = jest.fn().mockResolvedValueOnce({
      data: null,
      error: new Error("Not found"),
    });
    const eqMock = jest.fn().mockReturnValueOnce({ single: singleMock });
    const selectMock = jest.fn().mockReturnValueOnce({ eq: eqMock });
    (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    const detail = await inventoryService.getMovementDetail("non-existent");
    expect(detail).toBeNull();
    consoleSpy.mockRestore();
  });

  it("mapea correctamente el detalle numérico de items en getMovementDetail", async () => {
    const rawDetail = {
      id: "mov-2",
      movement_number: "9",
      movement_type: "issue",
      warehouse_id: "wh-1",
      user_id: "u-2",
      reference: "DESP-01",
      notes: "Venta mostrador",
      status: "completed",
      created_at: "2026-12-05T16:00:00Z",
      warehouses: { name: "Bodega Principal" },
      profiles: { full_name: "Operador", email: "op@motosteel.com" },
      inventory_movement_items: [
        {
          id: "item-1",
          product_id: "prod-1",
          quantity: "3.0000",
          unit_cost: "20000.0000",
          total_cost: "60000.0000",
          products: { name: "Bomba delantera" },
        },
      ],
    };

    const singleMock = jest.fn().mockResolvedValueOnce({ data: rawDetail, error: null });
    const eqMock = jest.fn().mockReturnValueOnce({ single: singleMock });
    const selectMock = jest.fn().mockReturnValueOnce({ eq: eqMock });
    (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

    const detail = await inventoryService.getMovementDetail("mov-2");
    expect(detail).not.toBeNull();
    expect(detail?.items[0]).toEqual({
      id: "item-1",
      product_id: "prod-1",
      product_name: "Bomba delantera",
      quantity: 3,
      unit_cost: 20000,
      total_cost: 60000,
    });
  });
});
