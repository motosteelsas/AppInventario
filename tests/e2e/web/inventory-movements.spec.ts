import { test, expect } from "@playwright/test";
import {
  createInitialMockState,
  E2E_CONFIG,
  loginAs,
  setupSafeSupabaseMock,
} from "./helpers/testEnv";

test.describe("Flujos E2E Web: Inventario, Entradas, Salidas y Traslados", () => {
  test("7-10. Consulta inventario, registra entrada, registra salida y bloquea sobregiro", async ({
    page,
  }) => {
    const state = createInitialMockState("warehouse");
    await setupSafeSupabaseMock(page, state);

    await loginAs(page, E2E_CONFIG.warehouseEmail, E2E_CONFIG.warehousePassword);
    await expect(page.getByText("Operaciones de Inventario")).toBeVisible();

    // 7. Consulta de existencias (Stock)
    await page.getByText("Stock", { exact: true }).first().click();
    await expect(page.getByText("Bomba delantera 3D").first()).toBeVisible();
    await expect(page.getByText("10 und")).toBeVisible();

    // 8. Registrar Entrada (+5 unidades a $50.000 sobre Negro-Cromado que tiene 10 und -> 15 und)
    await page.getByText("Entrada", { exact: true }).click();
    await expect(page.getByText("Agregar Producto", { exact: true })).toBeVisible();
    await page.getByText("Agregar Producto", { exact: true }).click();
    await page.getByText("Negro-Cromado", { exact: true }).last().click();

    const inputs = page.getByPlaceholder("0.00");
    await inputs.nth(0).fill("5");
    await inputs.nth(1).fill("50000");
    await page.getByText("Confirmar y Registrar Movimiento").click();

    // Debe volver y reflejar 15 und en Stock
    await page.getByText("Stock", { exact: true }).first().click();
    await expect(page.getByText("15 und")).toBeVisible();

    // 9. Registrar Salida (primero valida bloqueo de sobregiro y luego ejecuta salida válida de 3)
    await page.getByText("Salida", { exact: true }).last().click();
    await expect(page.getByText("Salida de Inventario")).toBeVisible();
    await expect(page.getByText("Productos Incluidos (0)")).toBeVisible();
    await page.getByText("Agregar Producto", { exact: true }).last().click();
    await expect(page.getByText("Seleccione un producto del catálogo:").last()).toBeVisible();
    await page.getByText("Negro-Cromado", { exact: true }).last().click();

    await page.getByPlaceholder("0.00").last().fill("99");
    await page.getByText("Confirmar y Registrar Movimiento").last().click();
    await expect(page.getByText(/No es posible despachar 99 unidades/i)).toBeVisible();

    await page.getByPlaceholder("0.00").last().fill("3");
    await page.getByText("Confirmar y Registrar Movimiento").last().click();

    // Verificar en Historial de Movimientos que quedaron registradas Entrada y Salida
    await page.getByText("Movimientos", { exact: true }).first().click();
    await expect(page.getByText("#3")).toBeVisible();
  });

  test("10b. Registra Ajuste (+) con justificación obligatoria y consulta detalle del movimiento", async ({
    page,
  }) => {
    const state = createInitialMockState("admin");
    await setupSafeSupabaseMock(page, state);

    await loginAs(page, E2E_CONFIG.adminEmail, E2E_CONFIG.adminPassword);
    await expect(page.getByText("Indicadores Clave del Inventario")).toBeVisible();

    await page.getByText("Stock", { exact: true }).first().click();
    await expect(page.getByText("Ajuste", { exact: true }).last()).toBeVisible();
    await page.getByText("Ajuste", { exact: true }).last().click();

    await expect(page.getByText("Ajuste Positivo (+)")).toBeVisible();

    await page.getByText("Agregar Producto", { exact: true }).last().click();
    await page.getByText("Negro-Azul", { exact: true }).last().click();
    await page.getByPlaceholder("0.00").nth(0).fill("2");

    // Validar que exige justificación obligatoria antes de enviar
    await page.getByText("Confirmar y Registrar Movimiento").last().click();
    await expect(
      page.getByText(/Para ajustes de inventario, la justificación en las notas es obligatoria/i)
    ).toBeVisible();

    await page
      .getByPlaceholder("Obligatorio: explique el motivo del ajuste de inventario...")
      .last()
      .fill("Conteo físico mensual bodega");
    await page.getByText("Confirmar y Registrar Movimiento").last().click();

    await page.getByText("Movimientos", { exact: true }).first().click();
    await expect(page.getByText("#2")).toBeVisible();
    await page.getByText("#2").click();
    await expect(page.getByText("Ajuste Positivo (+)").last()).toBeVisible();
    await expect(page.getByText("Conteo físico mensual bodega").last()).toBeVisible();
  });
});
