import { test, expect } from "@playwright/test";
import {
  createInitialMockState,
  E2E_CONFIG,
  loginAs,
  setupSafeSupabaseMock,
} from "./helpers/testEnv";

test.describe("Flujos E2E Web: Autenticación, Persistencia y Cierre de Sesión", () => {
  test("1. Rechaza credenciales inválidas mostrando alerta de error", async ({ page }) => {
    const state = createInitialMockState("admin");
    await setupSafeSupabaseMock(page, state);

    await loginAs(page, E2E_CONFIG.adminEmail, "WRONG_PASS");

    await expect(
      page.getByText("Credenciales inválidas. Verifique su correo y contraseña.")
    ).toBeVisible();
  });

  test("2. Inicio de sesión exitoso, persistencia tras recargar y cierre de sesión", async ({
    page,
  }) => {
    const state = createInitialMockState("admin");
    await setupSafeSupabaseMock(page, state);

    // Inicio de sesión
    await loginAs(page, E2E_CONFIG.adminEmail, E2E_CONFIG.adminPassword);
    await expect(page.getByText("Indicadores Clave del Inventario")).toBeVisible();
    await expect(page.getByText("Admin E2E")).toBeVisible();

    // Persistencia de sesión al recargar la página
    await page.reload();
    await expect(page.getByText("Indicadores Clave del Inventario")).toBeVisible();
    await expect(page.getByText("Admin E2E")).toBeVisible();

    // Cierre de sesión desde el botón en WebHeader
    await page.getByLabel("Cerrar Sesión").click();

    await expect(page.getByText("Iniciar Sesión")).toBeVisible();
  });
});
