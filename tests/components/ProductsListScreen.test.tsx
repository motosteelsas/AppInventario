jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/products/services/productService", () => ({
  productService: {
    getProductsWithInventory: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService } from "@/features/products/services/productService";
import ProductsListScreen from "@app/products/index";

describe("ProductsListScreen (Catálogo agrupado por variaciones y RBAC)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
  });

  it("agrupa productos con variaciones bajo una misma tarjeta mostrando stock total y badges", async () => {
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValueOnce([
      {
        product_id: "p-1",
        product_name: "Bomba delantera 3D",
        product_variant: "Negro-Cromado",
        product_description: null,
        sale_price: 80000,
        warehouse_id: "wh-1",
        warehouse_name: "Bodega Principal",
        quantity: 4,
        average_cost: 45000,
        total_value: 180000,
        updated_at: "2026-12-05T15:00:00Z",
      },
      {
        product_id: "p-2",
        product_name: "Bomba delantera 3D",
        product_variant: "Negro-Azul",
        product_description: null,
        sale_price: 80000,
        warehouse_id: "wh-1",
        warehouse_name: "Bodega Principal",
        quantity: 6,
        average_cost: 45000,
        total_value: 270000,
        updated_at: "2026-12-05T15:00:00Z",
      },
    ]);

    const { getByText } = await render(<ProductsListScreen />);

    await waitFor(() => {
      expect(getByText("Bomba delantera 3D")).toBeTruthy();
      expect(getByText("Negro-Cromado")).toBeTruthy();
      expect(getByText("Negro-Azul")).toBeTruthy();
      expect(getByText(/Stock total: 10 unid\./)).toBeTruthy();
    });
  });

  it("oculta el botón Nuevo Producto para rol supervisor (solo lectura)", async () => {
    (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValueOnce([]);

    const { queryByText, getByText } = await render(<ProductsListScreen />);

    await waitFor(() => {
      expect(getByText("No se encontraron productos")).toBeTruthy();
    });
    expect(queryByText("Nuevo Producto")).toBeNull();
    expect(queryByText("Crear Primer Producto")).toBeNull();
  });

  it("muestra banner de error cuando falla la consulta de inventario", async () => {
    (productService.getProductsWithInventory as jest.Mock).mockRejectedValueOnce(
      new Error("Error de conexión con Supabase")
    );

    const { getByText } = await render(<ProductsListScreen />);

    await waitFor(() => {
      expect(getByText("Error de conexión con Supabase")).toBeTruthy();
    });
  });

  it("dispara búsqueda en tiempo real al escribir en el buscador", async () => {
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValue([]);

    const { getByPlaceholderText } = await render(<ProductsListScreen />);

    await fireEvent.changeText(
      getByPlaceholderText(
        "Buscar producto o variación (ej: Bomba, Cromada, Negro-Azul)..."
      ),
      "Cromada"
    );

    await waitFor(() => {
      expect(productService.getProductsWithInventory).toHaveBeenCalledWith("Cromada");
    });
  });
});
