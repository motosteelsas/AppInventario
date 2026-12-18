jest.mock("@/lib/supabase", () => ({
  supabase: {
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

import { supabase } from "@/lib/supabase";
import {
  RETURN_OWNERS,
  RETURN_PLATFORMS,
  returnService,
} from "@/features/returns/services/returnService";

describe("returnService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("expone únicamente los propietarios MotoSteel y Jhon y las 4 plataformas definidas", () => {
    expect(RETURN_OWNERS).toEqual(["MotoSteel", "Jhon"]);
    expect(RETURN_PLATFORMS).toEqual([
      "Mercado Libre",
      "Dropi / Contraentrega",
      "Tienda Web / Shopify",
      "WhatsApp / Venta Directa",
    ]);
  });

  it("consulta devoluciones paginadas en servidor mediante RPC get_returns con filtros y búsqueda", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: [
        {
          id: "ret-1",
          return_number: 12,
          owner: "Jhon",
          platform: "Mercado Libre",
          status: "pending",
          condition: "good",
          restocked: false,
          movement_id: null,
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          user_id: "u-1",
          user_name: "Operador",
          reason: "Cliente canceló",
          notes: null,
          created_at: "2026-12-09T15:00:00Z",
          updated_at: "2026-12-09T15:00:00Z",
          items: [
            {
              id: "ri-1",
              product_id: "prod-1",
              product_name: "Bomba delantera 3D",
              product_variant: "Negro-Azul",
              quantity: 2,
            },
          ],
        },
      ],
      error: null,
    });

    const results = await returnService.getReturns({
      owner: "Jhon",
      platform: "Mercado Libre",
      status: "pending",
      search: "  bomba ",
      limit: 25,
      offset: 50,
    });

    expect(supabase.rpc).toHaveBeenCalledWith("get_returns", {
      p_owner: "Jhon",
      p_platform: "Mercado Libre",
      p_status: "pending",
      p_search: "bomba",
      p_start_date: null,
      p_end_date: null,
      p_limit: 25,
      p_offset: 50,
    });
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({
      return_number: 12,
      owner: "Jhon",
      total_units: 2,
      warehouse_name: "Bodega Principal",
      user_name: "Operador",
    });
  });

  it("fuerza p_restock=false cuando el propietario es Jhon al invocar createReturn", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: {
        return_id: "ret-jhon",
        return_number: 15,
        status: "pending",
        movement_id: null,
      },
      error: null,
    });

    await returnService.createReturn({
      owner: "Jhon",
      platform: "Dropi / Contraentrega",
      warehouse_id: "wh-1",
      condition: "good",
      restock: true,
      reason: "  No entregó transportadora ",
      notes: " ",
      items: [{ product_id: "prod-1", quantity: 1 }],
    });

    expect(supabase.rpc).toHaveBeenCalledWith("create_return", {
      p_owner: "Jhon",
      p_platform: "Dropi / Contraentrega",
      p_warehouse_id: "wh-1",
      p_condition: "good",
      p_restock: false,
      p_reason: "No entregó transportadora",
      p_notes: null,
      p_items: [{ product_id: "prod-1", quantity: 1 }],
    });
  });

  it("permite reingreso al stock (p_restock=true) cuando el propietario es MotoSteel", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: {
        return_id: "ret-ms",
        return_number: 16,
        status: "restocked",
        movement_id: "mov-10",
      },
      error: null,
    });

    const res = await returnService.createReturn({
      owner: "MotoSteel",
      platform: "Tienda Web / Shopify",
      warehouse_id: "wh-1",
      condition: "good",
      restock: true,
      items: [{ product_id: "prod-1", quantity: 3 }],
    });

    expect(supabase.rpc).toHaveBeenCalledWith("create_return", {
      p_owner: "MotoSteel",
      p_platform: "Tienda Web / Shopify",
      p_warehouse_id: "wh-1",
      p_condition: "good",
      p_restock: true,
      p_reason: null,
      p_notes: null,
      p_items: [{ product_id: "prod-1", quantity: 3 }],
    });
    expect(res.movement_id).toBe("mov-10");
  });

  it("actualiza el estado de una devolución mediante RPC update_return_status", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: true, error: null });

    const ok = await returnService.updateReturnStatus(
      "ret-1",
      "delivered_to_owner",
      "Entregada en bodega"
    );

    expect(ok).toBe(true);
    expect(supabase.rpc).toHaveBeenCalledWith("update_return_status", {
      p_return_id: "ret-1",
      p_new_status: "delivered_to_owner",
      p_notes: "Entregada en bodega",
    });
  });

  it("traduce al español el error permission denied (código 42501) sobre devoluciones", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: null,
      error: {
        code: "42501",
        message: "permission denied for table returns",
      },
    });

    await expect(returnService.getReturns()).rejects.toThrow(
      "Permiso denegado para la tabla de devoluciones. Verifica los permisos del usuario en la base de datos."
    );
    consoleSpy.mockRestore();
  });

  it("hace fallback a consulta directa con range si PostgREST devuelve PGRST202 para get_returns", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: null,
      error: {
        code: "PGRST202",
        message: "Could not find the function public.get_returns",
      },
    });

    const queryBuilder: any = {
      select: jest.fn().mockReturnThis(),
      order: jest.fn().mockReturnThis(),
      range: jest.fn().mockResolvedValueOnce({ data: [], error: null }),
    };
    (supabase.from as jest.Mock).mockReturnValueOnce(queryBuilder);

    await returnService.getReturns({ limit: 25, offset: 50 });

    expect(queryBuilder.range).toHaveBeenCalledWith(50, 74);
  });
});
