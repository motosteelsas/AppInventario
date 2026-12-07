import { supabase } from "@/lib/supabase";

export interface ProductInventoryItem {
  product_id: string;
  product_name: string;
  product_variant: string | null;
  product_description: string | null;
  sale_price: number;
  warehouse_id: string;
  warehouse_name: string;
  quantity: number;
  average_cost: number;
  total_value: number;
  updated_at: string;
}

export interface ProductDetail {
  id: string;
  name: string;
  variant: string | null;
  description: string | null;
  sale_price: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductVariantInput {
  variant: string;
  initial_cost: number;
  sale_price: number;
  initial_quantity: number;
}

export const productService = {
  // Obtener lista de productos con inventario y búsqueda por nombre
  async getProductsWithInventory(search?: string): Promise<ProductInventoryItem[]> {
    const { data, error } = await supabase.rpc("get_inventory", {
      p_warehouse_id: null,
      p_search: search && search.trim() !== "" ? search.trim() : null,
    });

    if (error) {
      console.error("Error al obtener inventario de productos:", error);
      throw error;
    }
    return (data || []) as ProductInventoryItem[];
  },

  // Obtener detalle de un producto específico
  async getProductById(id: string): Promise<ProductDetail | null> {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      console.error("Error al obtener detalle del producto:", error);
      throw error;
    }
    return data as ProductDetail;
  },

  // Crear producto simple o con una variación específica (autorizado para Admin y Bodega)
  async createProduct(
    name: string,
    description?: string,
    salePrice?: number,
    initialCost?: number,
    initialQuantity?: number,
    variant?: string
  ) {
    const { data, error } = await supabase.rpc("create_product", {
      p_name: name.trim(),
      p_description: description && description.trim() !== "" ? description.trim() : null,
      p_sale_price: salePrice || 0,
      p_initial_cost: initialCost || 0,
      p_initial_quantity: initialQuantity || 0,
      p_variant: variant && variant.trim() !== "" ? variant.trim() : null,
    });

    if (error) {
      console.error("Error al crear producto:", error);
      throw error;
    }
    return data;
  },

  // Crear producto con múltiples variaciones en una sola transacción atómica
  async createProductWithVariants(name: string, variants: ProductVariantInput[]) {
    const { data, error } = await supabase.rpc("create_product_with_variants", {
      p_name: name.trim(),
      p_variants: variants.map((v) => ({
        variant: v.variant.trim(),
        initial_cost: v.initial_cost || 0,
        sale_price: v.sale_price || 0,
        initial_quantity: v.initial_quantity || 0,
      })),
    });

    if (error) {
      console.error("Error al crear producto con variaciones:", error);
      throw error;
    }
    return data;
  },

  // Actualizar datos generales (autorizado SOLO para Administrador)
  async updateProduct(
    id: string,
    name: string,
    description?: string,
    salePrice?: number,
    variant?: string
  ) {
    const { data, error } = await supabase.rpc("update_product", {
      p_id: id,
      p_name: name.trim(),
      p_description: description && description.trim() !== "" ? description.trim() : null,
      p_sale_price: salePrice || 0,
      p_variant: variant && variant.trim() !== "" ? variant.trim() : null,
    });

    if (error) {
      console.error("Error al actualizar producto:", error);
      throw error;
    }
    return data;
  },

  // Eliminación lógica del producto (autorizado para Admin y Bodega)
  async deleteProduct(id: string): Promise<boolean> {
    const { data, error } = await supabase.rpc("delete_product", {
      p_id: id,
    });

    if (error) {
      console.error("Error al eliminar lógicamente producto:", error);
      throw error;
    }
    return !!data;
  },

  // Obtener movimientos históricos del producto (kardex)
  async getProductMovements(productId: string) {
    const { data, error } = await supabase.rpc("get_product_movements", {
      p_product_id: productId,
    });

    if (error) {
      console.error("Error al obtener movimientos del producto:", error);
      throw error;
    }
    return data || [];
  },
};
