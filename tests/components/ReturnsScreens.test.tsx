jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/returns/services/returnService", () => ({
  RETURN_OWNERS: ["MotoSteel", "Jhon"],
  RETURN_PLATFORMS: [
    "Mercado Libre",
    "Dropi / Contraentrega",
    "Tienda Web / Shopify",
    "WhatsApp / Venta Directa",
  ],
  returnService: {
    getReturns: jest.fn(),
    getReturnDetail: jest.fn(),
    createReturn: jest.fn(),
    updateReturnStatus: jest.fn(),
  },
}));

jest.mock("@/features/inventory/services/inventoryService", () => ({
  inventoryService: {
    getDefaultWarehouse: jest.fn(),
  },
}));

jest.mock("@/features/products/services/productService", () => ({
  productService: {
    getProductsWithInventory: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { returnService } from "@/features/returns/services/returnService";
import { inventoryService } from "@/features/inventory/services/inventoryService";
import { productService } from "@/features/products/services/productService";
import ReturnsListScreen from "@app/returns/index";
import NewReturnScreen from "@app/returns/new";
import ReturnDetailScreen from "@app/returns/[id]";

describe("Módulo de Devoluciones (Listado, Registro y Detalle)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "ret-1" });
    (inventoryService.getDefaultWarehouse as jest.Mock).mockResolvedValue({
      id: "wh-1",
      name: "Bodega Principal Moto Steel",
    });
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValue([
      {
        product_id: "prod-1",
        product_name: "Bomba delantera 3D",
        product_variant: "Negro-Azul",
        quantity: 10,
        average_cost: 45000,
      },
    ]);
  });

  describe("ReturnsListScreen", () => {
    it("renderiza devoluciones, totales por propietario y permite registrar devoluciones a supervisor", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });
      (returnService.getReturns as jest.Mock).mockResolvedValue([
        {
          id: "ret-1",
          return_number: 1,
          owner: "MotoSteel",
          platform: "Mercado Libre",
          status: "restocked",
          condition: "good",
          restocked: true,
          movement_id: "mov-1",
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          user_id: "u-1",
          user_name: "Admin",
          reason: "Cliente canceló",
          notes: null,
          created_at: "2026-12-09T15:00:00Z",
          updated_at: "2026-12-09T15:00:00Z",
          total_units: 2,
          items: [
            {
              id: "ri-1",
              product_id: "prod-1",
              product_name: "Bomba delantera 3D",
              product_variant: "Negro-Azul",
              quantity: 2,
            },
          ],
        },
        {
          id: "ret-2",
          return_number: 2,
          owner: "Jhon",
          platform: "WhatsApp / Venta Directa",
          status: "pending",
          condition: "good",
          restocked: false,
          movement_id: null,
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          user_id: "u-1",
          user_name: "Bodega",
          reason: null,
          notes: null,
          created_at: "2026-12-09T15:30:00Z",
          updated_at: "2026-12-09T15:30:00Z",
          total_units: 1,
          items: [
            {
              id: "ri-2",
              product_id: "prod-1",
              product_name: "Bomba delantera 3D",
              product_variant: "Negro-Azul",
              quantity: 1,
            },
          ],
        },
      ]);

      const { getByText } = await render(<ReturnsListScreen />);

      await waitFor(() => {
        expect(getByText("#DEV-1")).toBeTruthy();
        expect(getByText("#DEV-2")).toBeTruthy();
        expect(getByText("Total Listado")).toBeTruthy();
      });

      expect(getByText("Registrar Devolución")).toBeTruthy();

      await fireEvent.press(getByText("#DEV-2"));
      expect(router.push).toHaveBeenCalledWith("/returns/ret-2");
    });

    it("permite a bodega navegar a /returns/new", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "warehouse" });
      (returnService.getReturns as jest.Mock).mockResolvedValue([]);

      const { getByText } = await render(<ReturnsListScreen />);

      await waitFor(() => {
        expect(getByText("Registrar Devolución")).toBeTruthy();
      });

      await fireEvent.press(getByText("Registrar Devolución"));
      expect(router.push).toHaveBeenCalledWith("/returns/new");
    });
  });

  describe("NewReturnScreen", () => {
    it("permite el acceso a supervisor para registrar devoluciones", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });
      const { getByText } = await render(<NewReturnScreen />);

      await waitFor(() => {
        expect(getByText("Guardar Devolución")).toBeTruthy();
      });
    });

    it("valida propietario obligatorio y no incluye campo de número de pedido ni guía", async () => {
      const { getByText, queryByPlaceholderText } = await render(<NewReturnScreen />);

      await waitFor(() => {
        expect(getByText("Guardar Devolución")).toBeTruthy();
      });

      expect(queryByPlaceholderText(/pedido|guía/i)).toBeNull();

      await fireEvent.press(getByText("Guardar Devolución"));
      expect(
        getByText("Seleccione a quién pertenece el producto devuelto (MotoSteel o Jhon).")
      ).toBeTruthy();
    });

    it("permite elegir Jhon en el dropdown sin alterar stock de MotoSteel y registrar la devolución", async () => {
      (returnService.createReturn as jest.Mock).mockResolvedValueOnce({
        return_id: "ret-new",
        return_number: 5,
        status: "pending",
        movement_id: null,
      });

      const { getByTestId, getByText } = await render(<NewReturnScreen />);

      await waitFor(() => {
        expect(getByTestId("return-owner-dropdown")).toBeTruthy();
      });

      // Seleccionar Jhon en el dropdown de propietario
      await fireEvent.press(getByTestId("return-owner-dropdown"));
      await fireEvent.press(getByText("Jhon"));

      expect(
        getByText(
          "Los productos de Jhon se registran únicamente para control y entrega; no modifican el stock de Moto Steel."
        )
      ).toBeTruthy();

      // Seleccionar plataforma
      await fireEvent.press(getByTestId("return-platform-dropdown"));
      await fireEvent.press(getByText("Mercado Libre"));

      // Agregar producto
      await fireEvent.press(getByText("Agregar Producto"));
      await fireEvent.press(getByText("Bomba delantera 3D"));

      await fireEvent.press(getByText("Guardar Devolución"));

      await waitFor(() => {
        expect(returnService.createReturn).toHaveBeenCalledWith(
          expect.objectContaining({
            owner: "Jhon",
            platform: "Mercado Libre",
            restock: false,
            items: [{ product_id: "prod-1", quantity: 1 }],
          })
        );
        expect(router.back).toHaveBeenCalled();
      });
    });

    it("permite elegir MotoSteel y reingresar automáticamente al inventario si está en buen estado", async () => {
      (returnService.createReturn as jest.Mock).mockResolvedValueOnce({
        return_id: "ret-ms",
        return_number: 6,
        status: "restocked",
        movement_id: "mov-99",
      });

      const { getByTestId, getByText } = await render(<NewReturnScreen />);

      await waitFor(() => {
        expect(getByTestId("return-owner-dropdown")).toBeTruthy();
      });

      await fireEvent.press(getByTestId("return-owner-dropdown"));
      await fireEvent.press(getByText("MotoSteel"));

      expect(getByText("Reingresar unidades al inventario vendible")).toBeTruthy();

      await fireEvent.press(getByTestId("return-platform-dropdown"));
      await fireEvent.press(getByText("Dropi / Contraentrega"));

      await fireEvent.press(getByText("Agregar Producto"));
      await fireEvent.press(getByText("Bomba delantera 3D"));

      await fireEvent.press(getByText("Guardar Devolución"));

      await waitFor(() => {
        expect(returnService.createReturn).toHaveBeenCalledWith(
          expect.objectContaining({
            owner: "MotoSteel",
            platform: "Dropi / Contraentrega",
            restock: true,
          })
        );
      });
    });
  });

  describe("ReturnDetailScreen", () => {
    it("permite marcar una devolución de Jhon como Entregada a Jhon", async () => {
      (returnService.getReturnDetail as jest.Mock)
        .mockResolvedValueOnce({
          id: "ret-1",
          return_number: 4,
          owner: "Jhon",
          platform: "Tienda Web / Shopify",
          status: "pending",
          condition: "good",
          restocked: false,
          movement_id: null,
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          user_id: "u-1",
          user_name: "Operador",
          reason: "Cliente canceló pedido",
          notes: "Caja intacta",
          created_at: "2026-12-09T15:00:00Z",
          updated_at: "2026-12-09T15:00:00Z",
          total_units: 2,
          items: [
            {
              id: "ri-1",
              product_id: "prod-1",
              product_name: "Bomba delantera 3D",
              product_variant: "Negro-Azul",
              quantity: 2,
            },
          ],
        })
        .mockResolvedValueOnce({
          id: "ret-1",
          return_number: 4,
          owner: "Jhon",
          platform: "Tienda Web / Shopify",
          status: "delivered_to_owner",
          condition: "good",
          restocked: false,
          movement_id: null,
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          user_id: "u-1",
          user_name: "Operador",
          reason: "Cliente canceló pedido",
          notes: "Caja intacta",
          created_at: "2026-12-09T15:00:00Z",
          updated_at: "2026-12-09T15:10:00Z",
          total_units: 2,
          items: [
            {
              id: "ri-1",
              product_id: "prod-1",
              product_name: "Bomba delantera 3D",
              product_variant: "Negro-Azul",
              quantity: 2,
            },
          ],
        });
      (returnService.updateReturnStatus as jest.Mock).mockResolvedValueOnce(true);

      const { getByText } = await render(<ReturnDetailScreen />);

      await waitFor(() => {
        expect(getByText("#DEV-4")).toBeTruthy();
        expect(getByText("Marcar Entregada a Jhon")).toBeTruthy();
      });

      await fireEvent.press(getByText("Marcar Entregada a Jhon"));
      await waitFor(() => expect(getByText("Confirmar Cambio de Estado")).toBeTruthy());
      await fireEvent.press(getByText("Confirmar"));

      await waitFor(() => {
        expect(returnService.updateReturnStatus).toHaveBeenCalledWith(
          "ret-1",
          "delivered_to_owner"
        );
      });
    });
  });
});
