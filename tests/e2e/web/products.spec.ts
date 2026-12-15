import { test, expect } from "@playwright/test";
import {
  createInitialMockState,
  E2E_CONFIG,
  loginAs,
  setupSafeSupabaseMock,
} from "./helpers/testEnv";

test.describe("Flujos E2E Web: Consulta, Creación y Edición de Productos y Variaciones", () => {
  test("4-6. Consulta catálogo agrupado, crea producto con variaciones y edita producto", async ({
    page,
  }) => {
    const state = createInitialMockState("admin");
    await setupSafeSupabaseMock(page, state);

    await loginAs(page, E2E_CONFIG.adminEmail, E2E_CONFIG.adminPassword);
    await expect(page.getByText("Indicadores Clave del Inventario")).toBeVisible();

    // Ir a Productos desde el header fijo
    await page.getByText("Productos", { exact: true }).first().click();
    await expect(page.getByText("Bomba delantera 3D")).toBeVisible();
    await expect(page.getByText("Negro-Cromado")).toBeVisible();
    await expect(page.getByText("Negro-Azul")).toBeVisible();

    // Crear nuevo producto con variaciones
    await page.getByText("Nuevo Producto").click();
    await page.getByPlaceholder("Ej: Bomba delantera 3D").fill("Manigueta Racing");
    await page.getByText("Con Variaciones (Colores / Acabados)").click();
    await page.getByText("Cromada", { exact: true }).click();
    await page.getByText("Dorada", { exact: true }).click();

    await page.getByPlaceholder("Ej: 45000").fill("20000");
    await page.getByPlaceholder("Ej: 75000").fill("40000");
    await page.getByText("Aplicar a todas").click();

    const zeroInputs = page.getByPlaceholder("0");
    await zeroInputs.nth(2).fill("5");
    await zeroInputs.nth(5).fill("3");

    await page.getByText("Guardar 2 Variaciones").click();

    // Verificar en catálogo
    await expect(page.getByText("Manigueta Racing", { exact: true })).toBeVisible();

    // Abrir detalle de Bomba delantera 3D (Negro-Cromado) y editarlo
    await page.getByText("Negro-Cromado").click();
    await expect(page.getByText("Editar Producto")).toBeVisible();
    await expect(page.getByText("Entrada", { exact: true })).toBeVisible();

    await page.getByText("Editar Producto").click();
    await expect(page.getByText("Guardar Cambios")).toBeVisible();
    await page.getByPlaceholder("Ej: Bomba delantera 3D").last().fill("Bomba delantera 3D Pro");
    await page.getByText("Guardar Cambios").click();

    // Volver al catálogo (refresca con useFocusEffect) y confirmar el nombre actualizado
    await page.getByText("Productos", { exact: true }).first().click();
    await expect(page.getByText("Bomba delantera 3D Pro").first()).toBeVisible();
  });
});
