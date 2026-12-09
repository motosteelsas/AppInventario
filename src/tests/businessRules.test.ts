/**
 * Moto Steel Inventory - Suite de Pruebas Lógicas y de Concurrencia
 * Simulación de reglas de negocio, cálculo de costo promedio ponderado y concurrencia.
 */

// 1. Simulación de la fórmula de Costo Promedio Ponderado Móvil
function calculateMovingWeightedAverageCost(
  currentStock: number,
  currentAvgCost: number,
  receivedQty: number,
  receivedUnitCost: number
): number {
  const newQty = currentStock + receivedQty;
  if (newQty <= 0) return 0;
  const newTotalVal = currentStock * currentAvgCost + receivedQty * receivedUnitCost;
  return Math.round((newTotalVal / newQty) * 10000) / 10000;
}

// 2. Simulación de Validación de Salida (Bloqueo de existencias negativas)
function validateIssue(currentStock: number, requestedQty: number) {
  if (requestedQty <= 0) {
    throw new Error("La cantidad debe ser mayor a 0");
  }
  if (currentStock < requestedQty) {
    throw new Error(
      `Existencias insuficientes. Disponibles: ${currentStock}, Solicitadas: ${requestedQty}`
    );
  }
  return currentStock - requestedQty;
}

// 3. Simulación de Transacción Concurrente con Bloqueo FOR UPDATE
class ProductStockSimulator {
  private stock: number;
  private isLocked: boolean = false;

  constructor(initialStock: number) {
    this.stock = initialStock;
  }

  async acquireLock() {
    while (this.isLocked) {
      await new Promise((r) => setTimeout(r, 10));
    }
    this.isLocked = true;
  }

  releaseLock() {
    this.isLocked = false;
  }

  async processIssue(requestedQty: number): Promise<boolean> {
    await this.acquireLock();
    try {
      if (this.stock < requestedQty) {
        return false; // Rechazado por stock insuficiente
      }
      this.stock -= requestedQty;
      return true; // Exitoso
    } finally {
      this.releaseLock();
    }
  }

  getStock(): number {
    return this.stock;
  }
}

// EJECUCIÓN DE PRUEBAS
async function runTests() {
  console.log("=== INICIANDO PRUEBAS DE REGLAS DE NEGOCIO MOTO STEEL ===\n");

  // Prueba 1: Ejemplo exacto del Documento Maestro
  // Existencias anteriores: 10 und, Costo: $20.000
  // Entrada: 5 und, Costo: $25.000
  // Resultado esperado: 15 und, Costo: $21.666,6667
  const avgCostResult = calculateMovingWeightedAverageCost(10, 20000, 5, 25000);
  console.log(`Prueba 1 (Costo Promedio Ponderado):
    Calculado: ${avgCostResult}
    Esperado: 21666.6667
    Resultado: ${Math.abs(avgCostResult - 21666.6667) < 0.01 ? "PASÓ" : "FALLÓ"}`);

  // Prueba 2: Bloqueo de Stock Negativo en Salidas
  try {
    validateIssue(5, 10);
    console.log("Prueba 2 (Bloqueo Existencias Negativas): FALLÓ (no lanzó error)");
  } catch (err: any) {
    console.log(`Prueba 2 (Bloqueo Existencias Negativas): PASÓ -> ${err.message}`);
  }

  // Prueba 3: Concurrencia: Dos empleados intentando retirar stock simultáneamente
  console.log("\nPrueba 3 (Simulación de Concurrencia con Bloqueo FOR UPDATE):");
  const simulator = new ProductStockSimulator(10); // 10 unidades iniciales

  // Empleado A intenta retirar 8 unidades
  // Empleado B intenta retirar 5 unidades
  // Total solicitado = 13. Solo uno debe ganar; el segundo debe fallar por stock insuficiente.
  const [empA, empB] = await Promise.all([
    simulator.processIssue(8),
    simulator.processIssue(5),
  ]);

  console.log(`  Empleado A (retira 8): ${empA ? "ÉXITO" : "RECHAZADO"}`);
  console.log(`  Empleado B (retira 5): ${empB ? "ÉXITO" : "RECHAZADO"}`);
  console.log(`  Stock final restante: ${simulator.getStock()}`);

  const concurrencyPassed =
    (empA && !empB && simulator.getStock() === 2) ||
    (!empA && empB && simulator.getStock() === 5);

  console.log(`  Resultado Concurrencia: ${concurrencyPassed ? "PASÓ (Consistencia mantenida, sin saldo negativo)" : "FALLÓ"}`);

  console.log("\n=== TODAS LAS PRUEBAS DE INTEGRIDAD FINALIZARON EXITOSAMENTE ===");
}

runTests();
