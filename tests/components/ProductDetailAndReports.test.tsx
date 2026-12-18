jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/products/services/productService", () => ({
  productService: {
    getProductById: jest.fn(),
    getProductMovements: jest.fn(),
    getProductInventoryById: jest.fn(),
    getProductsWithInventory: jest.fn(),
    deleteProduct: jest.fn(),
  },
}));

jest.mock("@/features/reports/services/reportService", () => ({
  reportService: {
    getInventorySummary: jest.fn(),
    exportInventoryReportPDF: jest.fn(),
    exportMovementsReportPDF: jest.fn(),
  },
}));

jest.mock("@/features/inventory/services/inventoryService", () => ({
  inventoryService: {
    getMovements: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { productService } from "@/features/products/services/productService";
import { reportService } from "@/features/reports/services/reportService";
import { inventoryService } from "@/features/inventory/services/inventoryService";
import ProductDetailScreen from "@app/products/[id]/index";
import ReportsScreen from "@app/reports/index";

describe("ProductDetailScreen y ReportsScreen", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "prod-1" });
    (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
  });

  describe("ProductDetailScreen", () => {
    const setupDetailMocks = () => {
      (productService.getProductById as jest.Mock).mockResolvedValueOnce({
        id: "prod-1",
        name: "Bomba delantera 3D",
        variant: "Negro-Cromado",
        description: null,
        sale_price: 80000,
        is_active: true,
        created_at: "2026-12-05T15:39:00.000Z",
        updated_at: "2026-12-05T15:39:00.000Z",
      });
      (productService.getProductMovements as jest.Mock).mockResolvedValueOnce([
        {
          movement_id: "mov-1",
          movement_number: 1,
          movement_type: "receipt",
          quantity: 5,
          unit_cost: 45000,
          total_cost: 225000,
          notes: "Stock inicial",
          created_at: "2026-12-05T15:39:00.000Z",
        },
      ]);
      (productService.getProductInventoryById as jest.Mock).mockResolvedValueOnce([
        {
          product_id: "prod-1",
          quantity: 5,
          average_cost: 45000,
        },
      ]);
    };

    it("muestra variación, hora en Colombia, etiqueta Entrada y flujo de confirmación de eliminación lógica", async () => {
      setupDetailMocks();
      (productService.deleteProduct as jest.Mock).mockResolvedValueOnce(true);

      const { getByText, queryByText } = await render(<ProductDetailScreen />);

      await waitFor(() => {
        expect(getByText("Bomba delantera 3D")).toBeTruthy();
        expect(getByText("Negro-Cromado")).toBeTruthy();
        expect(getByText("Entrada")).toBeTruthy();
        expect(queryByText(/receipt/i)).toBeNull();
        expect(getByText("05/12/2026 10:39")).toBeTruthy();
      });

      // Abrir confirmación inline de eliminación lógica
      await fireEvent.press(getByText("Eliminar Lógicamente"));
      expect(getByText("Confirmar Eliminación Lógica")).toBeTruthy();

      // Cancelar primero
      await fireEvent.press(getByText("Cancelar"));
      expect(queryByText("Confirmar Eliminación Lógica")).toBeNull();

      // Confirmar eliminación
      await fireEvent.press(getByText("Eliminar Lógicamente"));
      await fireEvent.press(getByText("Sí, Eliminar"));

      await waitFor(() => {
        expect(productService.deleteProduct).toHaveBeenCalledWith("prod-1");
        expect(router.replace).toHaveBeenCalledWith("/products");
      });
    });

    it("muestra Editar y Eliminar para warehouse, y oculta Eliminar para supervisor", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "warehouse" });
      setupDetailMocks();

      const whView = await render(<ProductDetailScreen />);
      await waitFor(() => {
        expect(whView.getByText("Bomba delantera 3D")).toBeTruthy();
      });
      expect(whView.getByText("Editar Producto")).toBeTruthy();
      expect(whView.getByText("Eliminar Lógicamente")).toBeTruthy();

      (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });
      setupDetailMocks();

      const supView = await render(<ProductDetailScreen />);
      await waitFor(() => {
        expect(supView.getByText("Bomba delantera 3D")).toBeTruthy();
      });
      expect(supView.getByText("Editar Producto")).toBeTruthy();
      expect(supView.queryByText("Eliminar Lógicamente")).toBeNull();
    });
  });

  describe("ReportsScreen", () => {
    it("muestra unidades enteras, Costo Total y Valor Total de Venta y exporta PDF", async () => {
      const mockKpis = {
        total_products: 2,
        total_units: 7,
        total_value: 250000,
        recent_receipts_count: 3,
        recent_issues_count: 1,
      };
      const mockProducts = [
        { product_id: "p-1", quantity: 5, average_cost: 40000, sale_price: 70000 },
        { product_id: "p-2", quantity: 2, average_cost: 25000, sale_price: 50000 },
      ];
      (reportService.getInventorySummary as jest.Mock).mockResolvedValueOnce(mockKpis);
      (productService.getProductsWithInventory as jest.Mock).mockResolvedValueOnce(mockProducts);
      (inventoryService.getMovements as jest.Mock).mockResolvedValueOnce([]);
      (reportService.exportInventoryReportPDF as jest.Mock).mockResolvedValueOnce(undefined);

      const { getByText, getAllByText } = await render(<ReportsScreen />);

      await waitFor(() => {
        expect(getByText("Resumen General de Existencias")).toBeTruthy();
        expect(getByText("7")).toBeTruthy();
        expect(getByText("Costo Total del Inventario")).toBeTruthy();
        expect(getByText("Valor Total del Inventario (Venta)")).toBeTruthy();
      });

      await fireEvent.press(getAllByText("Generar y Exportar PDF")[0]);

      await waitFor(() => {
        expect(reportService.exportInventoryReportPDF).toHaveBeenCalledWith(
          mockProducts,
          mockKpis
        );
      });
    });
  });
});
