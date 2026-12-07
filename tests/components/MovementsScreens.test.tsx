jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/inventory/services/inventoryService", () => ({
  inventoryService: {
    getMovements: jest.fn(),
    getMovementDetail: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { inventoryService } from "@/features/inventory/services/inventoryService";
import MovementsListScreen from "@app/movements/index";
import MovementDetailScreen from "@app/movements/[id]";

describe("MovementsListScreen y MovementDetailScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "mov-1" });
  });

  describe("MovementsListScreen", () => {
    it("renderiza movimientos, filtra por tipo y navega al detalle", async () => {
      (inventoryService.getMovements as jest.Mock).mockResolvedValue([
        {
          id: "mov-1",
          movement_number: 15,
          movement_type: "receipt",
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          user_id: "u-1",
          user_name: "Carlos Bodega",
          reference: "FAC-990",
          notes: "Compra",
          status: "completed",
          created_at: "2026-12-05T15:39:00.000Z",
          total_items: 2,
          total_movement_cost: 250000,
        },
        {
          id: "mov-2",
          movement_number: 16,
          movement_type: "issue",
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          user_id: "u-1",
          user_name: "Carlos Bodega",
          reference: null,
          notes: "Despacho",
          status: "completed",
          created_at: "2026-12-05T16:10:00.000Z",
          total_items: 1,
          total_movement_cost: 80000,
        },
      ]);

      const { getByText } = await render(<MovementsListScreen />);

      await waitFor(() => {
        expect(getByText("#15")).toBeTruthy();
        expect(getByText("Entrada")).toBeTruthy();
        expect(getByText("Salida")).toBeTruthy();
        expect(getByText("05/12/2026 10:39")).toBeTruthy();
      });

      await fireEvent.press(getByText("Entradas"));
      expect(inventoryService.getMovements).toHaveBeenCalledWith({
        type: "receipt",
      });

      await fireEvent.press(getByText("#15"));
      expect(router.push).toHaveBeenCalledWith("/movements/mov-1");
    });

    it("muestra mensaje de error cuando falla getMovements", async () => {
      (inventoryService.getMovements as jest.Mock).mockRejectedValueOnce(
        new Error("Fallo de lectura en Supabase")
      );

      const { getByText } = await render(<MovementsListScreen />);

      await waitFor(() => {
        expect(getByText("Fallo de lectura en Supabase")).toBeTruthy();
      });
    });

    it("muestra estado vacío sin botón de crear para rol supervisor", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });
      (inventoryService.getMovements as jest.Mock).mockResolvedValueOnce([]);

      const { getByText, queryByText } = await render(<MovementsListScreen />);

      await waitFor(() => {
        expect(getByText("No se registraron movimientos")).toBeTruthy();
      });
      expect(queryByText("Registrar Primer Movimiento")).toBeNull();
    });
  });

  describe("MovementDetailScreen", () => {
    it("muestra movimiento no encontrado si getMovementDetail retorna null", async () => {
      (inventoryService.getMovementDetail as jest.Mock).mockResolvedValueOnce(
        null
      );

      const { getByText } = await render(<MovementDetailScreen />);

      await waitFor(() => {
        expect(getByText("Movimiento no encontrado")).toBeTruthy();
      });

      await fireEvent.press(getByText("Regresar"));
      expect(router.back).toHaveBeenCalled();
    });

    it("muestra encabezado inmutable, fecha Colombia con segundos y cantidades enteras", async () => {
      (inventoryService.getMovementDetail as jest.Mock).mockResolvedValueOnce({
        id: "mov-1",
        movement_number: 22,
        movement_type: "adjustment_out",
        warehouse_id: "wh-1",
        warehouse_name: "Bodega Principal Moto Steel",
        user_id: "u-1",
        user_name: "Ana Admin",
        user_email: "ana@motosteel.com",
        reference: "AJ-01",
        notes: "Ajuste por merma en conteo físico",
        status: "completed",
        created_at: "2026-12-05T15:39:42.000Z",
        items: [
          {
            id: "item-1",
            product_id: "prod-1",
            product_name: "Bomba delantera 3D",
            quantity: 3,
            unit_cost: 45000,
            total_cost: 135000,
          },
        ],
      });

      const { getByText, queryByText } = await render(<MovementDetailScreen />);

      await waitFor(() => {
        expect(getByText("Movimiento #22")).toBeTruthy();
        expect(getByText("Ajuste Negativo (-)")).toBeTruthy();
        expect(getByText("05/12/2026 10:39:42")).toBeTruthy();
        expect(getByText("1. Bomba delantera 3D")).toBeTruthy();
        expect(getByText("3")).toBeTruthy();
        expect(queryByText("3.00")).toBeNull();
        expect(getByText("Ajuste por merma en conteo físico")).toBeTruthy();
      });
    });
  });
});
