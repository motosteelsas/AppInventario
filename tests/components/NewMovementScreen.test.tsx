jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/products/services/productService", () => ({
  productService: {
    getProductsWithInventory: jest.fn(),
  },
}));

jest.mock("@/features/inventory/services/inventoryService", () => ({
  inventoryService: {
    getDefaultWarehouse: jest.fn(),
    createInventoryMovement: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService } from "@/features/products/services/productService";
import { inventoryService } from "@/features/inventory/services/inventoryService";
import NewMovementScreen from "@app/inventory/movement-new";

describe("NewMovementScreen (Registro de entradas, salidas, ajustes y RBAC)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ type: "issue" });
    (inventoryService.getDefaultWarehouse as jest.Mock).mockResolvedValue({
      id: "wh-1",
      name: "Bodega Principal Moto Steel",
    });
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValue([
      {
        product_id: "prod-1",
        product_name: "Bomba delantera 3D",
        product_variant: "Negro-Cromado",
        quantity: 5,
        average_cost: 45000,
        sale_price: 80000,
      },
    ]);
  });

  it("bloquea el acceso al rol supervisor (solo admin y warehouse ejecutan movimientos)", async () => {
    (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });

    const { getByText } = await render(<NewMovementScreen />);

    await waitFor(() => {
      expect(getByText("Acceso Restringido")).toBeTruthy();
      expect(
        getByText(
          "Su rol no tiene autorización para registrar movimientos en el inventario."
        )
      ).toBeTruthy();
    });
    expect(inventoryService.createInventoryMovement).not.toHaveBeenCalled();
  });

  it("valida existencias insuficientes cuando se intenta despachar más stock del disponible", async () => {
    (useAuth as jest.Mock).mockReturnValue({ role: "warehouse" });

    const { getByText, getByPlaceholderText } = await render(<NewMovementScreen />);

    await waitFor(() => {
      expect(getByText("Agregar Producto")).toBeTruthy();
    });

    // Abrir selector y agregar Bomba delantera 3D (Stock: 5)
    await fireEvent.press(getByText("Agregar Producto"));
    await waitFor(() => {
      expect(getByText("Bomba delantera 3D")).toBeTruthy();
      expect(getByText("Negro-Cromado")).toBeTruthy();
    });
    await fireEvent.press(getByText("Bomba delantera 3D"));

    // Intentar retirar 10 unidades cuando solo hay 5 disponibles
    const qtyInput = getByPlaceholderText("0.00");
    await fireEvent.changeText(qtyInput, "10");

    await fireEvent.press(getByText("Confirmar y Registrar Movimiento"));

    await waitFor(() => {
      expect(
        getByText(/No es posible despachar 10 unidades.*existencias disponibles son 5/i)
      ).toBeTruthy();
    });
    expect(inventoryService.createInventoryMovement).not.toHaveBeenCalled();
  });
});
