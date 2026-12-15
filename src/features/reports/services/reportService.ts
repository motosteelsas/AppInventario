import { supabase } from "@/lib/supabase";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { formatColombiaDate } from "@/utils/dateFormat";

export interface InventorySummaryKPIs {
  total_products: number;
  total_units: number;
  total_value: number;
  recent_receipts_count: number;
  recent_issues_count: number;
}

export const reportService = {
  // Obtener indicadores calculados en tiempo real desde PostgreSQL
  async getInventorySummary(): Promise<InventorySummaryKPIs> {
    const { data, error } = await supabase.rpc("get_inventory_summary", {
      p_warehouse_id: null,
    });

    if (error) {
      console.error("Error al obtener resumen de inventario:", error);
      throw error;
    }

    return (data || {
      total_products: 0,
      total_units: 0,
      total_value: 0,
      recent_receipts_count: 0,
      recent_issues_count: 0,
    }) as InventorySummaryKPIs;
  },

  // Generar y compartir reporte PDF de Existencias Actuales y Valorización
  async exportInventoryReportPDF(items: any[], summary: InventorySummaryKPIs) {
    const nowFormatted = formatColombiaDate(new Date(), { withSeconds: true });
    const formatCurrency = (val: number) =>
      new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
      }).format(val);

    const totalSaleValue = items.reduce(
      (sum, it) => sum + Number(it.quantity || 0) * Number(it.sale_price || 0),
      0
    );

    const rowsHtml = items
      .map(
        (it, idx) => `
        <tr style="border-bottom: 1px solid #E5E7EB; ${idx % 2 === 0 ? "background-color: #F9FAFB;" : ""}">
          <td style="padding: 10px; font-size: 12px; color: #121212;">${it.product_name}${it.product_variant ? ` <span style="background:#111111;color:#EAD32D;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:bold;margin-left:4px;">${it.product_variant}</span>` : ""}</td>
          <td style="padding: 10px; font-size: 12px; text-align: center; font-weight: bold; color: #121212;">${Math.round(Number(it.quantity)).toLocaleString("es-CO")}</td>
          <td style="padding: 10px; font-size: 12px; text-align: right; color: #121212;">${formatCurrency(Number(it.average_cost))}</td>
          <td style="padding: 10px; font-size: 12px; text-align: right; color: #A16207;">${formatCurrency(Number(it.sale_price || 0))}</td>
          <td style="padding: 10px; font-size: 12px; text-align: right; font-weight: bold; color: #059669;">${formatCurrency(Number(it.total_value))}</td>
        </tr>
      `
      )
      .join("");

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Reporte de Inventario - Moto Steel</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 30px; color: #121212; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #DC2626; padding-bottom: 15px; margin-bottom: 20px; }
            .logo { font-size: 26px; font-weight: 900; letter-spacing: -1px; }
            .logo span { color: #DC2626; }
            .report-title { font-size: 18px; font-weight: bold; color: #121212; text-align: right; }
            .date { font-size: 11px; color: #6B7280; text-align: right; }
            .kpis { display: flex; gap: 15px; margin-bottom: 25px; }
            .kpi-card { flex: 1; background: #F3F4F6; padding: 12px; border-radius: 8px; border: 1px solid #E5E7EB; text-align: center; }
            .kpi-label { font-size: 10px; color: #6B7280; text-transform: uppercase; font-weight: bold; }
            .kpi-value { font-size: 18px; font-weight: 900; color: #121212; margin-top: 4px; }
            table { width: 100%; border-collapse: collapse; margin-top: 10px; }
            th { background-color: #121212; color: #FFFFFF; font-size: 11px; text-transform: uppercase; padding: 10px; text-align: left; }
            .footer { margin-top: 40px; border-top: 1px solid #E5E7EB; padding-top: 15px; font-size: 10px; color: #6B7280; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="logo">MOTO <span>STEEL</span></div>
            <div>
              <div class="report-title">INFORME OFICIAL DE EXISTENCIAS Y VALORIZACIÓN</div>
              <div class="date">Generado el: ${nowFormatted} (Zona Horaria: Colombia)</div>
            </div>
          </div>

          <div class="kpis">
            <div class="kpi-card">
              <div class="kpi-label">Productos Activos</div>
              <div class="kpi-value">${summary.total_products}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Unidades Físicas</div>
              <div class="kpi-value">${Math.round(Number(summary.total_units)).toLocaleString("es-CO")}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Costo Total Inventario</div>
              <div class="kpi-value" style="color: #059669;">${formatCurrency(summary.total_value)}</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Valor Total (Venta)</div>
              <div class="kpi-value" style="color: #A16207;">${formatCurrency(totalSaleValue)}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th style="text-align: center;">Existencias</th>
                <th style="text-align: right;">Costo Unit.</th>
                <th style="text-align: right;">Precio Venta</th>
                <th style="text-align: right;">Costo Total</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="footer">
            Documento emitido por el sistema centralizado Moto Steel Inventory. Información confidencial y protegida.
          </div>
        </body>
      </html>
    `;

    const printResult = await Print.printToFileAsync({ html: htmlContent });
    if (printResult?.uri && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(printResult.uri, {
        UTI: ".pdf",
        mimeType: "application/pdf",
        dialogTitle: "Exportar Reporte de Inventario Moto Steel",
      });
    }
  },

  // Generar y compartir reporte PDF de Historial de Movimientos
  async exportMovementsReportPDF(movements: any[]) {
    const nowFormatted = formatColombiaDate(new Date(), { withSeconds: true });
    const formatCurrency = (val: number) =>
      new Intl.NumberFormat("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0,
      }).format(val);

    const translateMovementType = (type: string) => {
      switch (type) {
        case "receipt":
          return "ENTRADA";
        case "issue":
          return "SALIDA";
        case "adjustment_in":
          return "AJUSTE (+)";
        case "adjustment_out":
          return "AJUSTE (-)";
        default:
          return type;
      }
    };

    const rowsHtml = movements
      .map(
        (m, idx) => `
        <tr style="border-bottom: 1px solid #E5E7EB; ${idx % 2 === 0 ? "background-color: #F9FAFB;" : ""}">
          <td style="padding: 8px; font-size: 11px; font-weight: bold; color: #121212;">#${m.movement_number}</td>
          <td style="padding: 8px; font-size: 11px; text-transform: uppercase; font-weight: bold;">${translateMovementType(m.movement_type)}</td>
          <td style="padding: 8px; font-size: 11px; color: #121212;">${formatColombiaDate(m.created_at)}</td>
          <td style="padding: 8px; font-size: 11px; color: #121212;">${m.user_name}</td>
          <td style="padding: 8px; font-size: 11px; text-align: center;">${m.total_items}</td>
          <td style="padding: 8px; font-size: 11px; text-align: right; font-weight: bold; color: #121212;">${formatCurrency(m.total_movement_cost)}</td>
        </tr>
      `
      )
      .join("");

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Reporte de Movimientos - Moto Steel</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 30px; color: #121212; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #DC2626; padding-bottom: 15px; margin-bottom: 20px; }
            .logo { font-size: 26px; font-weight: 900; letter-spacing: -1px; }
            .logo span { color: #DC2626; }
            .report-title { font-size: 18px; font-weight: bold; color: #121212; text-align: right; }
            .date { font-size: 11px; color: #6B7280; text-align: right; }
            table { width: 100%; border-collapse: collapse; margin-top: 15px; }
            th { background-color: #121212; color: #FFFFFF; font-size: 10px; text-transform: uppercase; padding: 8px; text-align: left; }
            .footer { margin-top: 40px; border-top: 1px solid #E5E7EB; padding-top: 15px; font-size: 10px; color: #6B7280; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header">
            <div class="logo">MOTO <span>STEEL</span></div>
            <div>
              <div class="report-title">HISTORIAL DE MOVIMIENTOS Y KARDEX</div>
              <div class="date">Generado el: ${nowFormatted} (Zona Horaria: Colombia)</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th>Núm</th>
                <th>Tipo</th>
                <th>Fecha y Hora</th>
                <th>Responsable</th>
                <th style="text-align: center;">Artículos</th>
                <th style="text-align: right;">Total Movimiento</th>
              </tr>
            </thead>
            <tbody>
              ${rowsHtml}
            </tbody>
          </table>

          <div class="footer">
            Historial inmutable emitido por el sistema Moto Steel Inventory.
          </div>
        </body>
      </html>
    `;

    const printResult = await Print.printToFileAsync({ html: htmlContent });
    if (printResult?.uri && (await Sharing.isAvailableAsync())) {
      await Sharing.shareAsync(printResult.uri, {
        UTI: ".pdf",
        mimeType: "application/pdf",
        dialogTitle: "Exportar Historial de Movimientos Moto Steel",
      });
    }
  },
};
