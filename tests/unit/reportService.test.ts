jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: jest.fn(),
  },
}));

import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { supabase } from "@/lib/supabase";
import { reportService } from "@/features/reports/services/reportService";

describe("reportService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("obtiene KPIs de inventario mediante get_inventory_summary", async () => {
    const kpis = {
      total_products: 12,
      total_units: 85,
      total_value: 4250000,
      recent_receipts_count: 6,
      recent_issues_count: 4,
    };
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: kpis, error: null });

    const res = await reportService.getInventorySummary();
    expect(supabase.rpc).toHaveBeenCalledWith("get_inventory_summary", {
      p_warehouse_id: null,
    });
    expect(res).toEqual(kpis);
  });

  it("genera PDF de existencias con Costo Total, Valor Total (Venta), variantes y unidades enteras", async () => {
    const items = [
      {
        product_name: "Bomba delantera 3D",
        product_variant: "Negro-Azul",
        quantity: 4,
        average_cost: 40000,
        sale_price: 70000,
        total_value: 160000,
      },
      {
        product_name: "Espejo estándar",
        product_variant: null,
        quantity: 2,
        average_cost: 15000,
        sale_price: 30000,
        total_value: 30000,
      },
    ];
    const summary = {
      total_products: 2,
      total_units: 6,
      total_value: 190000,
      recent_receipts_count: 2,
      recent_issues_count: 0,
    };

    await reportService.exportInventoryReportPDF(items, summary);

    expect(Print.printToFileAsync).toHaveBeenCalledTimes(1);

    const html: string = (Print.printToFileAsync as jest.Mock).mock.calls[0][0].html;
    // Verifica variante, costo total (190.000), valor venta total (4*70000 + 2*30000 = 340.000)
    expect(html).toContain("Bomba delantera 3D");
    expect(html).toContain("Negro-Azul");
    expect(html).toContain("Costo Total Inventario");
    expect(html).toContain("Valor Total (Venta)");
    expect(html).toContain("340.000");
    // No debe mostrar 6.00 ni 4.00
    expect(html).not.toContain(">6.00<");
    expect(html).not.toContain(">4.00<");

    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      "file:///mock-report.pdf",
      expect.objectContaining({ mimeType: "application/pdf" })
    );
  });

  it("traduce los tipos de movimiento a español en el PDF de movimientos", async () => {
    const movements = [
      {
        movement_number: 1,
        movement_type: "receipt",
        created_at: "2026-12-05T15:00:00Z",
        user_name: "Admin",
        total_items: 2,
        total_movement_cost: 90000,
      },
      {
        movement_number: 2,
        movement_type: "issue",
        created_at: "2026-12-05T16:00:00Z",
        user_name: "Bodega",
        total_items: 1,
        total_movement_cost: 45000,
      },
      {
        movement_number: 3,
        movement_type: "adjustment_in",
        created_at: "2026-12-05T17:00:00Z",
        user_name: "Bodega",
        total_items: 1,
        total_movement_cost: 20000,
      },
      {
        movement_number: 4,
        movement_type: "adjustment_out",
        created_at: "2026-12-05T18:00:00Z",
        user_name: "Bodega",
        total_items: 1,
        total_movement_cost: 20000,
      },
    ];

    await reportService.exportMovementsReportPDF(movements);

    const html: string = (Print.printToFileAsync as jest.Mock).mock.calls[0][0].html;
    expect(html).toContain("ENTRADA");
    expect(html).toContain("SALIDA");
    expect(html).toContain("AJUSTE (+)");
    expect(html).toContain("AJUSTE (-)");
    expect(html).not.toContain(">receipt<");
    expect(html).not.toContain(">issue<");
  });

  it("maneja respuesta sin uri en entorno Web (printToFileAsync retorna undefined) sin lanzar TypeError", async () => {
    (Print.printToFileAsync as jest.Mock).mockResolvedValueOnce(undefined);

    await expect(
      reportService.exportInventoryReportPDF([], {
        total_products: 0,
        total_units: 0,
        total_value: 0,
        recent_receipts_count: 0,
        recent_issues_count: 0,
      })
    ).resolves.toBeUndefined();

    expect(Sharing.shareAsync).not.toHaveBeenCalled();

    (Print.printToFileAsync as jest.Mock).mockResolvedValueOnce(undefined);
    await expect(reportService.exportMovementsReportPDF([])).resolves.toBeUndefined();
    expect(Sharing.shareAsync).not.toHaveBeenCalled();
  });
});
