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

  it("aplica paginación real con range(offset, offset + limit - 1) en getMovements", async () => {
    const queryBuilder: any = {
      select: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      range: jest.fn().mockResolvedValueOnce({ data: [], error: null }),
    };
    (supabase.from as jest.Mock).mockReturnValueOnce(queryBuilder);

    await inventoryService.getMovements({
      type: "issue",
      limit: 25,
      offset: 25,
    });

    expect(queryBuilder.eq).toHaveBeenCalledWith("movement_type", "issue");
    expect(queryBuilder.range).toHaveBeenCalledWith(25, 49);
  });

  it("lista bodegas activas y ejecuta createWarehouse vía RPC", async () => {
    const orderMock = jest.fn().mockResolvedValueOnce({
      data: [{ id: "wh-1", name: "Bodega Principal", description: null, is_active: true }],
      error: null,
    });
    const eqMock = jest.fn().mockReturnValueOnce({ order: orderMock });
    const selectMock = jest.fn().mockReturnValueOnce({ eq: eqMock });
    (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

    const list = await inventoryService.getActiveWarehouses();
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe("Bodega Principal");

    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: { id: "wh-2", name: "Bodega Norte", description: "Sede 2", is_active: true },
      error: null,
    });
    const created = await inventoryService.createWarehouse("  Bodega Norte  ", "  Sede 2 ");
    expect(supabase.rpc).toHaveBeenCalledWith("create_warehouse", {
      p_name: "Bodega Norte",
      p_description: "Sede 2",
    });
    expect(created.id).toBe("wh-2");
  });

  it("anula un movimiento invocando cancel_inventory_movement con motivo saneado", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: {
        cancelled_movement_id: "mov-1",
        cancelled_movement_number: 10,
        reversal_movement_id: "mov-11",
        reversal_movement_number: 11,
        status: "cancelled",
      },
      error: null,
    });

    const res = await inventoryService.cancelInventoryMovement("mov-1", "  Factura duplicada  ");

    expect(supabase.rpc).toHaveBeenCalledWith("cancel_inventory_movement", {
      p_movement_id: "mov-1",
      p_reason: "Factura duplicada",
    });
    expect(res.reversal_movement_number).toBe(11);
  });

  it("ejecuta traslado multi-bodega vía transfer_inventory con parámetros saneados", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: {
        out_movement_id: "mov-out",
        out_movement_number: 20,
        in_movement_id: "mov-in",
        in_movement_number: 21,
        is_duplicate: false,
      },
      error: null,
    });

    const res = await inventoryService.transferInventory({
      from_warehouse_id: "wh-1",
      to_warehouse_id: "wh-2",
      reference: "  TR-01  ",
      notes: "  Surtido sede norte  ",
      idempotency_key: "idem-tr-1",
      items: [{ product_id: "prod-1", quantity: 4 }],
    });

    expect(supabase.rpc).toHaveBeenCalledWith("transfer_inventory", {
      p_from_warehouse_id: "wh-1",
      p_to_warehouse_id: "wh-2",
      p_reference: "TR-01",
      p_notes: "Surtido sede norte",
      p_idempotency_key: "idem-tr-1",
      p_items: [{ product_id: "prod-1", quantity: 4 }],
    });
    expect(res.in_movement_id).toBe("mov-in");
  });
});
