jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: jest.fn(),
    from: jest.fn(),
  },
}));

import { supabase } from "@/lib/supabase";
import { productService } from "@/features/products/services/productService";

describe("productService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("consulta get_inventory limpiando espacios del término de búsqueda", async () => {
    const mockData = [
      {
        product_id: "prod-1",
        product_name: "Bomba delantera 3D",
        product_variant: "Negro-Cromado",
        sale_price: 75000,
        quantity: 10,
        average_cost: 45000,
        total_value: 450000,
      },
    ];
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: mockData, error: null });

    const result = await productService.getProductsWithInventory("  Bomba  ");

    expect(supabase.rpc).toHaveBeenCalledWith("get_inventory", {
      p_warehouse_id: null,
      p_search: "Bomba",
    });
    expect(result).toEqual(mockData);
  });

  it("envía p_search null cuando el texto de búsqueda está vacío", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: [], error: null });

    await productService.getProductsWithInventory("   ");

    expect(supabase.rpc).toHaveBeenCalledWith("get_inventory", {
      p_warehouse_id: null,
      p_search: null,
    });
  });

  it("crea un producto único enviando todos los parámetros saneados a create_product", async () => {
    const created = { id: "p-10", name: "Espejo Rizoma", sale_price: 60000 };
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: created, error: null });

    const res = await productService.createProduct(
      "  Espejo Rizoma  ",
      "  ",
      60000,
      32000,
      5,
      "  Negro  ",
      "  Yamaha  ",
      "  FZ 2.0  "
    );

    expect(supabase.rpc).toHaveBeenCalledWith("create_product", {
      p_name: "Espejo Rizoma",
      p_description: null,
      p_sale_price: 60000,
      p_initial_cost: 32000,
      p_initial_quantity: 5,
      p_variant: "Negro",
      p_brand: "Yamaha",
      p_motorcycle_reference: "FZ 2.0",
    });
    expect(res).toEqual(created);
  });

  it("crea múltiples variaciones en una transacción usando create_product_with_variants", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({
      data: [{ id: "v-1" }, { id: "v-2" }],
      error: null,
    });

    const res = await productService.createProductWithVariants(
      "  Bomba delantera 3D ",
      [
        { variant: " Negro-Cromado ", initial_cost: 45000, sale_price: 75000, initial_quantity: 4 },
        { variant: "Negro-Azul", initial_cost: 45000, sale_price: 75000, initial_quantity: 6 },
      ],
      "  Bajaj  ",
      "  Pulsar NS 200  "
    );

    expect(supabase.rpc).toHaveBeenCalledWith("create_product_with_variants", {
      p_name: "Bomba delantera 3D",
      p_variants: [
        { variant: "Negro-Cromado", initial_cost: 45000, sale_price: 75000, initial_quantity: 4 },
        { variant: "Negro-Azul", initial_cost: 45000, sale_price: 75000, initial_quantity: 6 },
      ],
      p_brand: "Bajaj",
      p_motorcycle_reference: "Pulsar NS 200",
    });
    expect(res).toHaveLength(2);
  });

  it("actualiza producto con nombre, variación, marca, referencia y precio de venta vía update_product", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: { id: "p-1" }, error: null });

    await productService.updateProduct(
      "p-1",
      " Bomba 3D ",
      undefined,
      80000,
      " Cromada ",
      " Honda ",
      " CB 190R "
    );

    expect(supabase.rpc).toHaveBeenCalledWith("update_product", {
      p_id: "p-1",
      p_name: "Bomba 3D",
      p_description: null,
      p_sale_price: 80000,
      p_variant: "Cromada",
      p_brand: "Honda",
      p_motorcycle_reference: "CB 190R",
    });
  });

  it("ejecuta eliminación lógica vía delete_product y retorna booleano", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: true, error: null });

    const deleted = await productService.deleteProduct("p-1");
    expect(supabase.rpc).toHaveBeenCalledWith("delete_product", { p_id: "p-1" });
    expect(deleted).toBe(true);
  });

  it("propaga el error cuando PostgreSQL rechaza la operación (ej: permiso denegado)", async () => {
    const dbError = new Error("Permiso denegado: solo el Administrador puede modificar datos");
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: null, error: dbError });

    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    await expect(productService.updateProduct("p-1", "Test")).rejects.toThrow(
      "Permiso denegado"
    );
    consoleSpy.mockRestore();
  });

  it("consulta getProductById seleccionando todos los campos", async () => {
    const mockProd = { id: "p-1", name: "Manigueta", variant: "Dorada", sale_price: 35000 };
    const singleMock = jest.fn().mockResolvedValueOnce({ data: mockProd, error: null });
    const eqMock = jest.fn().mockReturnValueOnce({ single: singleMock });
    const selectMock = jest.fn().mockReturnValueOnce({ eq: eqMock });
    (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

    const res = await productService.getProductById("p-1");
    expect(supabase.from).toHaveBeenCalledWith("products");
    expect(selectMock).toHaveBeenCalledWith("*");
    expect(eqMock).toHaveBeenCalledWith("id", "p-1");
    expect(res).toEqual(mockProd);
  });

  it("envía p_limit y p_offset cuando getProductsWithInventory se invoca paginado", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: [], error: null });

    await productService.getProductsWithInventory("Bomba", {
      warehouseId: "wh-2",
      limit: 30,
      offset: 60,
    });

    expect(supabase.rpc).toHaveBeenCalledWith("get_inventory", {
      p_warehouse_id: "wh-2",
      p_search: "Bomba",
      p_limit: 30,
      p_offset: 60,
    });
  });

  it("envía filtros de marca, referencia de moto, tipo de variante y orden a get_inventory", async () => {
    (supabase.rpc as jest.Mock).mockResolvedValueOnce({ data: [], error: null });

    await productService.getProductsWithInventory("", {
      limit: 30,
      offset: 0,
      brand: "Yamaha",
      motorcycleReference: "FZ 2.0",
      variantMode: "variant",
      sortBy: "sale_price_desc",
    });

    expect(supabase.rpc).toHaveBeenCalledWith("get_inventory", {
      p_warehouse_id: null,
      p_search: null,
      p_limit: 30,
      p_offset: 0,
      p_brand: "Yamaha",
      p_motorcycle_reference: "FZ 2.0",
      p_variant_mode: "variant",
      p_sort_by: "sale_price_desc",
    });
  });

  it("consulta existencias puntuales de un producto vía getProductInventoryById", async () => {
    const eqMock = jest.fn().mockResolvedValueOnce({
      data: [
        {
          product_id: "prod-1",
          warehouse_id: "wh-1",
          quantity: 5,
          average_cost: 40000,
          updated_at: "2026-12-10T10:00:00Z",
          warehouses: { name: "Bodega Principal" },
          products: {
            name: "Bomba delantera 3D",
            variant: "Negra",
            brand: "Bajaj",
            motorcycle_reference: "Pulsar NS 200",
            description: null,
            sale_price: 75000,
          },
        },
      ],
      error: null,
    });
    const selectMock = jest.fn(() => ({ eq: eqMock }));
    (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

    const res = await productService.getProductInventoryById("prod-1");

    expect(supabase.from).toHaveBeenCalledWith("inventory");
    expect(eqMock).toHaveBeenCalledWith("product_id", "prod-1");
    expect(res).toEqual([
      expect.objectContaining({
        product_id: "prod-1",
        product_name: "Bomba delantera 3D",
        warehouse_name: "Bodega Principal",
        quantity: 5,
        average_cost: 40000,
        total_value: 200000,
      }),
    ]);
  });
});
