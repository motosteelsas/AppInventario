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
    it("bloquea el acceso si el usuario no tiene un rol autorizado", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: null });

      const { getByText } = await render(<EditProductScreen />);

      expect(getByText("Acceso Restringido")).toBeTruthy();
      expect(
        getByText("Su rol no tiene autorización para modificar datos de productos.")
      ).toBeTruthy();

      await fireEvent.press(getByText("Regresar"));
      expect(router.back).toHaveBeenCalled();
      expect(productService.getProductById).not.toHaveBeenCalled();
    });

    it("permite acceder a edición de producto para roles supervisor y warehouse", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "warehouse" });
      (productService.getProductById as jest.Mock).mockResolvedValueOnce({
        id: "prod-1",
        name: "Bomba delantera 3D",
        brand: "Bajaj",
        motorcycle_reference: "Pulsar NS 200",
        variant: "Negro-Cromado",
        sale_price: 80000,
      });

      const { getByDisplayValue } = await render(<EditProductScreen />);
      await waitFor(() => {
        expect(getByDisplayValue("Bomba delantera 3D")).toBeTruthy();
      });
    });

    it("carga datos actuales, valida campos y guarda cambios como admin", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
      (productService.getProductById as jest.Mock).mockResolvedValueOnce({
        id: "prod-1",
        name: "Bomba delantera 3D",
        brand: "Bajaj",
        motorcycle_reference: "Pulsar NS 200",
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
        expect(getByDisplayValue("Bajaj")).toBeTruthy();
        expect(getByDisplayValue("Pulsar NS 200")).toBeTruthy();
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
      await fireEvent.changeText(getByDisplayValue("Bajaj"), "Yamaha");
      await fireEvent.changeText(getByDisplayValue("Pulsar NS 200"), "FZ 2.0");
      await fireEvent.press(getByText("Guardar Cambios"));

      await waitFor(() => {
        expect(productService.updateProduct).toHaveBeenCalledWith(
          "prod-1",
          "Bomba delantera 3D Pro",
          undefined,
          85000,
          "Negro-Azul",
          "Yamaha",
          "FZ 2.0"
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
      expect(getByText("Traslado")).toBeTruthy();

      await fireEvent.changeText(
        getByPlaceholderText("Buscar producto por nombre..."),
        "Cromado"
      );
      await waitFor(() => {
        expect(productService.getProductsWithInventory).toHaveBeenCalledWith(
          "Cromado",
          { limit: 30, offset: 0 }
        );
      });

      await fireEvent.press(
        getByText("Ver Historial Completo de Movimientos")
      );
      expect(router.push).toHaveBeenCalledWith("/movements");
    });

    it("muestra botones de registro rápido de movimientos para supervisor", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });
      (productService.getProductsWithInventory as jest.Mock).mockResolvedValueOnce(
        []
      );

      const { getByText } = await render(<InventoryOverviewScreen />);

      await waitFor(() => {
        expect(getByText("Ver Historial Completo de Movimientos")).toBeTruthy();
      });
      expect(getByText("Entrada")).toBeTruthy();
      expect(getByText("Salida")).toBeTruthy();
      expect(getByText("Ajuste")).toBeTruthy();
      expect(getByText("Traslado")).toBeTruthy();
    });

    it("filtra por marca, referencia de moto, producto único/con variante y ordena existencias", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
      (productService.getProductsWithInventory as jest.Mock).mockResolvedValue([
        {
          product_id: "p-1",
          product_name: "Kit Arrastre",
          product_variant: null,
          product_brand: "Yamaha",
          motorcycle_reference: "FZ 2.0",
          sale_price: 90000,
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          quantity: 10,
          average_cost: 50000,
          total_value: 500000,
        },
        {
          product_id: "p-2",
          product_name: "Bomba Freno",
          product_variant: "Cromada",
          product_brand: "Bajaj",
          motorcycle_reference: "Pulsar NS 200",
          sale_price: 120000,
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          quantity: 3,
          average_cost: 70000,
          total_value: 210000,
        },
      ]);

      const { getByText, getByPlaceholderText, queryByText } = await render(
        <InventoryOverviewScreen />
      );

      await waitFor(() => {
        expect(getByText("Kit Arrastre")).toBeTruthy();
        expect(getByText("Bomba Freno")).toBeTruthy();
      });

      // Filtrar por marca
      await fireEvent.changeText(getByPlaceholderText("Marca (ej: Yamaha)..."), "Yamaha");
      await waitFor(() => {
        expect(productService.getProductsWithInventory).toHaveBeenLastCalledWith(
          "",
          expect.objectContaining({ brand: "Yamaha" })
        );
      });
      expect(getByText("Kit Arrastre")).toBeTruthy();
      expect(queryByText("Bomba Freno")).toBeNull();

      // Limpiar y filtrar por Con Variante + referencia de moto
      await fireEvent.press(getByText("Limpiar filtros"));
      await fireEvent.changeText(getByPlaceholderText("Ref. moto (ej: NS 200)..."), "NS 200");
      await fireEvent.press(getByText("Con Variante"));
      await waitFor(() => {
        expect(productService.getProductsWithInventory).toHaveBeenLastCalledWith(
          "",
          expect.objectContaining({
            motorcycleReference: "NS 200",
            variantMode: "variant",
          })
        );
      });
      expect(getByText("Bomba Freno")).toBeTruthy();
      expect(queryByText("Kit Arrastre")).toBeNull();

      // Cambiar orden a Valor de Venta Descendente
      await fireEvent.press(getByText("Limpiar filtros"));
      await fireEvent.press(getByText("Alfabético Ascendente (A → Z)"));
      await fireEvent.press(getByText("Valor de Venta Descendente"));
      expect(productService.getProductsWithInventory).toHaveBeenLastCalledWith(
        "",
        expect.objectContaining({ sortBy: "sale_price_desc" })
      );
    });
  });
});
