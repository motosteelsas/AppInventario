jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/products/services/productService", () => ({
  productService: {
    getProductById: jest.fn(),
    updateProduct: jest.fn(),
    getProductsWithInventory: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService } from "@/features/products/services/productService";
import EditProductScreen from "@app/products/[id]/edit";
import InventoryOverviewScreen from "@app/inventory/index";

describe("EditProductScreen e InventoryOverviewScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "prod-1" });
  });

  describe("EditProductScreen", () => {
    it("bloquea el acceso si el rol no es admin (ej: warehouse)", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "warehouse" });

      const { getByText } = await render(<EditProductScreen />);

      expect(getByText("Acceso Restringido")).toBeTruthy();
      expect(
        getByText(
          "Solo los usuarios con rol de Administrador tienen autorización para modificar datos de productos."
        )
      ).toBeTruthy();

      await fireEvent.press(getByText("Regresar"));
      expect(router.back).toHaveBeenCalled();
      expect(productService.getProductById).not.toHaveBeenCalled();
    });

    it("carga datos actuales, valida campos y guarda cambios como admin", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
      (productService.getProductById as jest.Mock).mockResolvedValueOnce({
        id: "prod-1",
        name: "Bomba delantera 3D",
        variant: "Negro-Cromado",
        sale_price: 80000,
      });
      (productService.updateProduct as jest.Mock).mockResolvedValueOnce({
        id: "prod-1",
      });

      const { getByDisplayValue, getByText } = await render(
        <EditProductScreen />
      );

      await waitFor(() => {
        expect(getByDisplayValue("Bomba delantera 3D")).toBeTruthy();
        expect(getByDisplayValue("Negro-Cromado")).toBeTruthy();
        expect(getByDisplayValue("80000")).toBeTruthy();
      });

      // Validación nombre vacío
      await fireEvent.changeText(getByDisplayValue("Bomba delantera 3D"), "   ");
      await fireEvent.press(getByText("Guardar Cambios"));
      expect(getByText("El nombre del producto es obligatorio.")).toBeTruthy();

      // Validación precio negativo
      await fireEvent.changeText(
        getByDisplayValue("   "),
        "Bomba delantera 3D Pro"
      );
      await fireEvent.changeText(getByDisplayValue("80000"), "-500");
      await fireEvent.press(getByText("Guardar Cambios"));
      expect(
        getByText("El precio de venta debe ser un número válido mayor o igual a 0.")
      ).toBeTruthy();

      // Envío exitoso
      await fireEvent.changeText(getByDisplayValue("-500"), "85000");
      await fireEvent.changeText(
        getByDisplayValue("Negro-Cromado"),
        "Negro-Azul"
      );
      await fireEvent.press(getByText("Guardar Cambios"));

      await waitFor(() => {
        expect(productService.updateProduct).toHaveBeenCalledWith(
          "prod-1",
          "Bomba delantera 3D Pro",
          undefined,
          85000,
          "Negro-Azul"
        );
        expect(router.back).toHaveBeenCalled();
      });
    });

    it("muestra error cuando updateProduct falla en el servidor", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
      (productService.getProductById as jest.Mock).mockResolvedValueOnce({
        id: "prod-1",
        name: "Bomba",
        variant: null,
        sale_price: 50000,
      });
      (productService.updateProduct as jest.Mock).mockRejectedValueOnce(
        new Error("Error de permisos en PostgreSQL")
      );

      const { getByDisplayValue, getByText } = await render(
        <EditProductScreen />
      );

      await waitFor(() => {
        expect(getByDisplayValue("Bomba")).toBeTruthy();
      });

      await fireEvent.press(getByText("Guardar Cambios"));

      await waitFor(() => {
        expect(getByText("Error de permisos en PostgreSQL")).toBeTruthy();
      });
    });
  });

  describe("InventoryOverviewScreen", () => {
    it("muestra botones rápidos para bodega, busca existencias y navega al historial", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "warehouse" });
      (productService.getProductsWithInventory as jest.Mock).mockResolvedValue([
        {
          product_id: "p-1",
          product_name: "Bomba delantera 3D",
          product_variant: "Negro-Cromado",
          quantity: 12,
          average_cost: 45000,
          total_value: 540000,
        },
      ]);

      const { getByText, getByPlaceholderText } = await render(
        <InventoryOverviewScreen />
      );

      await waitFor(() => {
        expect(getByText("Bomba delantera 3D")).toBeTruthy();
        expect(getByText("Negro-Cromado")).toBeTruthy();
        expect(getByText("12 und")).toBeTruthy();
      });

      expect(getByText("Entrada")).toBeTruthy();
      expect(getByText("Salida")).toBeTruthy();
      expect(getByText("Ajuste")).toBeTruthy();

      await fireEvent.changeText(
        getByPlaceholderText("Buscar producto por nombre..."),
        "Cromado"
      );
      expect(productService.getProductsWithInventory).toHaveBeenCalledWith(
        "Cromado"
      );

      await fireEvent.press(
        getByText("Ver Historial Completo de Movimientos")
      );
      expect(router.push).toHaveBeenCalledWith("/movements");
    });

    it("oculta botones de registro rápido de movimientos para supervisor", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });
      (productService.getProductsWithInventory as jest.Mock).mockResolvedValueOnce(
        []
      );

      const { queryByText, getByText } = await render(
        <InventoryOverviewScreen />
      );

      await waitFor(() => {
        expect(getByText("Ver Historial Completo de Movimientos")).toBeTruthy();
      });
      expect(queryByText("Entrada")).toBeNull();
      expect(queryByText("Salida")).toBeNull();
      expect(queryByText("Ajuste")).toBeNull();
    });
  });
});
