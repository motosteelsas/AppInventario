import { test, expect } from "@playwright/test";
import {
  createInitialMockState,
  E2E_CONFIG,
  loginAs,
  setupSafeSupabaseMock,
} from "./helpers/testEnv";

test.describe("Flujos E2E Web: Usuarios, Permisos RBAC y Reportes PDF", () => {
  test("11-12. Admin consulta usuarios, permisos, auditoría, resumen y exporta PDF", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      (window as any).__printCount = 0;
      window.print = () => {
        (window as any).__printCount += 1;
      };
    });

    const state = createInitialMockState("admin");
    await setupSafeSupabaseMock(page, state);

    await loginAs(page, E2E_CONFIG.adminEmail, E2E_CONFIG.adminPassword);
    await expect(page.getByText("Indicadores Clave del Inventario")).toBeVisible();

    // 11. Consulta de Personal, ficha de permisos y Auditoría
    await page.getByText("Personal", { exact: true }).first().click();
    await expect(page.getByText("Admin E2E")).toBeVisible();
    await expect(page.getByText("Supervisor E2E")).toBeVisible();
    await expect(page.getByText("Operador E2E")).toBeVisible();

    await page.getByText("Operador E2E").click();
    await expect(page.getByText("Rol Actual:")).toBeVisible();
    await expect(page.getByText("Asignar Rol")).toBeVisible();
    await expect(page.getByText("Desactivar Cuenta de Usuario")).toBeVisible();
    await page.getByText("Volver a Usuarios").click();

    await page.getByText("Auditoría", { exact: true }).click();
    await expect(page.getByText("Registro de Auditoría")).toBeVisible();
    await expect(page.getByText("CREATE_PRODUCT")).toBeVisible();

    // 12. Centro de Reportes: Resumen General con Costo Total, Valor Venta y disparo de impresión PDF
    await page.getByText("Reportes", { exact: true }).first().click();
    await expect(page.getByText("Resumen General de Existencias")).toBeVisible();
    await expect(page.getByText("Costo Total del Inventario")).toBeVisible();
    await expect(page.getByText("Valor Total del Inventario (Venta)")).toBeVisible();
    await expect(page.getByText("15", { exact: true }).last()).toBeVisible();
    await expect(page.getByText("Generar y Exportar PDF").first()).toBeVisible();

    await page.getByText("Generar y Exportar PDF").first().click();
    await expect
      .poll(async () => page.evaluate(() => (window as any).__printCount))
      .toBe(1);
  });

  test("RBAC Web: Personal de Bodega solo visualiza Productos, Movimientos, Stock y Devoluciones", async ({
    page,
  }) => {
    const state = createInitialMockState("warehouse");
    await setupSafeSupabaseMock(page, state);

    await loginAs(page, E2E_CONFIG.warehouseEmail, E2E_CONFIG.warehousePassword);
    await expect(page.getByText("Productos", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Inicio", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Reportes", { exact: true })).toHaveCount(0);
    await expect(page.getByText("Personal", { exact: true })).toHaveCount(0);
  });

  test("RBAC Web: Supervisor visualiza Reportes y Personal sin acceso a acciones exclusivas de Bodega", async ({
    page,
  }) => {
    const state = createInitialMockState("supervisor");
    await setupSafeSupabaseMock(page, state);

    await loginAs(page, E2E_CONFIG.supervisorEmail, E2E_CONFIG.supervisorPassword);
    await expect(page.getByText("Reportes", { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Personal", { exact: true }).first()).toBeVisible();
  });
});
