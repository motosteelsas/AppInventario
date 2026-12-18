jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/products/services/productService", () => ({
  productService: {
    getProductsWithInventory: jest.fn(),
    getInactiveProducts: jest.fn(),
    restoreProduct: jest.fn(),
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

  it("muestra el botón Nuevo Producto para rol supervisor", async () => {
    (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValueOnce([]);

    const { getByText } = await render(<ProductsListScreen />);

    await waitFor(() => {
      expect(getByText("No se encontraron productos")).toBeTruthy();
    });
    expect(getByText("Crear Primer Producto")).toBeTruthy();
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
        "Buscar producto, marca, moto o variación..."
      ),
      "Cromada"
    );

    await waitFor(() => {
      expect(productService.getProductsWithInventory).toHaveBeenCalledWith("Cromada", {
        limit: 40,
        offset: 0,
      });
    });
  });

  it("muestra marca y referencia de moto y separa grupos de motos distintas", async () => {
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValueOnce([
      {
        product_id: "p-ns",
        product_name: "Kit Arrastre",
        product_variant: null,
        product_brand: "Bajaj",
        motorcycle_reference: "Pulsar NS 200",
        product_description: null,
        sale_price: 95000,
        warehouse_id: "wh-1",
        warehouse_name: "Bodega Principal",
        quantity: 4,
        average_cost: 60000,
        total_value: 240000,
        updated_at: "2026-12-11T10:00:00Z",
      },
      {
        product_id: "p-fz",
        product_name: "Kit Arrastre",
        product_variant: null,
        product_brand: "Yamaha",
        motorcycle_reference: "FZ 2.0",
        product_description: null,
        sale_price: 105000,
        warehouse_id: "wh-1",
        warehouse_name: "Bodega Principal",
        quantity: 6,
        average_cost: 65000,
        total_value: 390000,
        updated_at: "2026-12-11T10:00:00Z",
      },
    ]);

    const { getAllByText, getByText } = await render(<ProductsListScreen />);

    await waitFor(() => {
      expect(getAllByText("Kit Arrastre")).toHaveLength(2);
      expect(getByText("Bajaj")).toBeTruthy();
      expect(getByText("Pulsar NS 200")).toBeTruthy();
      expect(getByText("Yamaha")).toBeTruthy();
      expect(getByText("FZ 2.0")).toBeTruthy();
    });
  });

  it("permite cargar más páginas cuando se alcanza el tamaño de página", async () => {
    const page1 = Array.from({ length: 40 }, (_, idx) => ({
      product_id: `p-${idx + 1}`,
      product_name: `Producto ${idx + 1}`,
      product_variant: null,
      product_description: null,
      sale_price: 50000,
      warehouse_id: "wh-1",
      warehouse_name: "Bodega Principal",
      quantity: 5,
      average_cost: 25000,
      total_value: 125000,
      updated_at: "2026-12-10T10:00:00Z",
    }));

    (productService.getProductsWithInventory as jest.Mock)
      .mockResolvedValueOnce(page1)
      .mockResolvedValueOnce([
        {
          product_id: "p-41",
          product_name: "Producto 41",
          product_variant: null,
          product_description: null,
          sale_price: 55000,
          warehouse_id: "wh-1",
          warehouse_name: "Bodega Principal",
          quantity: 2,
          average_cost: 30000,
          total_value: 60000,
          updated_at: "2026-12-10T10:00:00Z",
        },
      ]);

    const { getByText } = await render(<ProductsListScreen />);

    await waitFor(() => {
      expect(getByText("Mostrando 40 productos")).toBeTruthy();
      expect(getByText("Cargar más")).toBeTruthy();
    });

    await fireEvent.press(getByText("Cargar más"));

    await waitFor(() => {
      expect(productService.getProductsWithInventory).toHaveBeenLastCalledWith("", {
        limit: 40,
        offset: 40,
      });
      expect(getByText("Mostrando 41 productos")).toBeTruthy();
    });
  });

  it("filtra por marca, referencia de moto, producto único/con variante y ordena catálogo", async () => {
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValue([
      {
        product_id: "p-ns",
        product_name: "Kit Arrastre",
        product_variant: null,
        product_brand: "Bajaj",
        motorcycle_reference: "Pulsar NS 200",
        product_description: null,
        sale_price: 95000,
        warehouse_id: "wh-1",
        warehouse_name: "Bodega Principal",
        quantity: 4,
        average_cost: 60000,
        total_value: 240000,
        updated_at: "2026-12-11T10:00:00Z",
      },
      {
        product_id: "p-bomba",
        product_name: "Bomba Freno",
        product_variant: "Cromada",
        product_brand: "Yamaha",
        motorcycle_reference: "FZ 2.0",
        product_description: null,
        sale_price: 120000,
        warehouse_id: "wh-1",
        warehouse_name: "Bodega Principal",
        quantity: 9,
        average_cost: 70000,
        total_value: 630000,
        updated_at: "2026-12-11T10:00:00Z",
      },
    ]);

    const { getByText, getByPlaceholderText, queryByText } = await render(
      <ProductsListScreen />
    );

    await waitFor(() => {
      expect(getByText("Kit Arrastre")).toBeTruthy();
      expect(getByText("Bomba Freno")).toBeTruthy();
    });

    await fireEvent.changeText(getByPlaceholderText("Marca (ej: Yamaha)..."), "Bajaj");
    expect(getByText("Kit Arrastre")).toBeTruthy();
    expect(queryByText("Bomba Freno")).toBeNull();

    await fireEvent.press(getByText("Limpiar filtros"));
    await fireEvent.press(getByText("Producto Único"));
    expect(getByText("Kit Arrastre")).toBeTruthy();
    expect(queryByText("Bomba Freno")).toBeNull();

    await fireEvent.press(getByText("Limpiar filtros"));
    await fireEvent.press(getByText("Alfabético Ascendente (A → Z)"));
    await fireEvent.press(getByText("Stock Descendente"));
    expect(productService.getProductsWithInventory).toHaveBeenLastCalledWith(
      "",
      expect.objectContaining({ sortBy: "stock_desc" })
    );
  });

  it("permite cambiar a Inactivos (Papelera) y restaurar un producto eliminado", async () => {
    (productService.getProductsWithInventory as jest.Mock).mockResolvedValueOnce([]);
    (productService.getInactiveProducts as jest.Mock)
      .mockResolvedValueOnce([
        {
          id: "prod-inact-1",
          name: "Guardabarro Inactivo",
          variant: "Negro",
          brand: "Yamaha",
          motorcycle_reference: "FZ 2.0",
          description: null,
          sale_price: 90000,
          updated_at: "2026-12-10T15:00:00Z",
        },
      ])
      .mockResolvedValueOnce([]);
    (productService.restoreProduct as jest.Mock).mockResolvedValueOnce(true);

    const { getByText, getAllByText } = await render(<ProductsListScreen />);

    await waitFor(() => {
      expect(getByText("Inactivos (Papelera)")).toBeTruthy();
    });

    await fireEvent.press(getByText("Inactivos (Papelera)"));

    await waitFor(() => {
      expect(getByText("Guardabarro Inactivo")).toBeTruthy();
      expect(getByText("Restaurar")).toBeTruthy();
    });

    await fireEvent.press(getByText("Restaurar"));
    await waitFor(() => {
      expect(getByText("Restaurar Producto")).toBeTruthy();
    });

    const restoreBtns = getAllByText("Restaurar");
    await fireEvent.press(restoreBtns[restoreBtns.length - 1]);

    await waitFor(() => {
      expect(productService.restoreProduct).toHaveBeenCalledWith("prod-inact-1");
    });
  });
});
