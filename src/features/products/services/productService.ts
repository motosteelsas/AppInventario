import { supabase } from "@/lib/supabase";

export interface ProductInventoryItem {
  product_id: string;
  product_name: string;
  product_variant: string | null;
  product_brand?: string | null;
  motorcycle_reference?: string | null;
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
  brand?: string | null;
  motorcycle_reference?: string | null;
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

export type InventoryVariantFilter = "all" | "simple" | "variant";

export type InventorySortOption =
  | "name_asc"
  | "name_desc"
  | "stock_asc"
  | "stock_desc"
  | "cost_asc"
  | "cost_desc"
  | "sale_price_asc"
  | "sale_price_desc";

export interface ProductInventoryQueryOptions {
  warehouseId?: string | null;
  limit?: number;
  offset?: number;
  brand?: string | null;
  motorcycleReference?: string | null;
  variantMode?: InventoryVariantFilter;
  sortBy?: InventorySortOption;
}

export const productService = {
  // Obtener lista de productos con inventario, filtros y ordenamiento (paginación opcional)
  async getProductsWithInventory(
    search?: string,
    options?: ProductInventoryQueryOptions
  ): Promise<ProductInventoryItem[]> {
    const cleanSearch = search && search.trim() !== "" ? search.trim() : null;
    const params: {
      p_warehouse_id: string | null;
      p_search: string | null;
      p_limit?: number | null;
      p_offset?: number;
      p_brand?: string | null;
      p_motorcycle_reference?: string | null;
      p_variant_mode?: InventoryVariantFilter;
      p_sort_by?: InventorySortOption;
    } = {
      p_warehouse_id: options?.warehouseId ?? null,
      p_search: cleanSearch,
    };

    if (typeof options?.limit === "number") {
      params.p_limit = options.limit;
      params.p_offset = options.offset ?? 0;
    }
    if (options?.brand !== undefined) {
      params.p_brand = options.brand && options.brand.trim() !== "" ? options.brand.trim() : null;
    }
    if (options?.motorcycleReference !== undefined) {
      params.p_motorcycle_reference =
        options.motorcycleReference && options.motorcycleReference.trim() !== ""
          ? options.motorcycleReference.trim()
          : null;
    }
    if (options?.variantMode && options.variantMode !== "all") {
      params.p_variant_mode = options.variantMode;
    }
    if (options?.sortBy && options.sortBy !== "name_asc") {
      params.p_sort_by = options.sortBy;
    }

    const { data, error } = await supabase.rpc("get_inventory", params);

    if (error) {
      // Si PostgREST aún tiene cacheada la firma anterior de get_inventory (PGRST202),
      // reintentar con los parámetros base para que el filtrado/orden local siga operando sin fallo.
      const hasExtendedArgs =
        params.p_brand !== undefined ||
        params.p_motorcycle_reference !== undefined ||
        params.p_variant_mode !== undefined ||
        params.p_sort_by !== undefined;

      if (error.code === "PGRST202" && hasExtendedArgs) {
        const { data: fallbackData, error: fallbackError } = await supabase.rpc(
          "get_inventory",
          {
            p_warehouse_id: params.p_warehouse_id,
            p_search: params.p_search,
          }
        );
        if (!fallbackError) {
          return (fallbackData || []) as ProductInventoryItem[];
        }
      }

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
    variant?: string,
    brand?: string,
    motorcycleReference?: string
  ) {
    const { data, error } = await supabase.rpc("create_product", {
      p_name: name.trim(),
      p_description: description && description.trim() !== "" ? description.trim() : null,
      p_sale_price: salePrice || 0,
      p_initial_cost: initialCost || 0,
      p_initial_quantity: initialQuantity || 0,
      p_variant: variant && variant.trim() !== "" ? variant.trim() : null,
      p_brand: brand && brand.trim() !== "" ? brand.trim() : null,
      p_motorcycle_reference:
        motorcycleReference && motorcycleReference.trim() !== ""
          ? motorcycleReference.trim()
          : null,
    });

    if (error) {
      console.error("Error al crear producto:", error);
      throw error;
    }
    return data;
  },

  // Crear producto con múltiples variaciones en una sola transacción atómica
  async createProductWithVariants(
    name: string,
    variants: ProductVariantInput[],
    brand?: string,
    motorcycleReference?: string
  ) {
    const { data, error } = await supabase.rpc("create_product_with_variants", {
      p_name: name.trim(),
      p_variants: variants.map((v) => ({
        variant: v.variant.trim(),
        initial_cost: v.initial_cost || 0,
        sale_price: v.sale_price || 0,
        initial_quantity: v.initial_quantity || 0,
      })),
      p_brand: brand && brand.trim() !== "" ? brand.trim() : null,
      p_motorcycle_reference:
        motorcycleReference && motorcycleReference.trim() !== ""
          ? motorcycleReference.trim()
          : null,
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
    variant?: string,
    brand?: string,
    motorcycleReference?: string
  ) {
    const { data, error } = await supabase.rpc("update_product", {
      p_id: id,
      p_name: name.trim(),
      p_description: description && description.trim() !== "" ? description.trim() : null,
      p_sale_price: salePrice || 0,
      p_variant: variant && variant.trim() !== "" ? variant.trim() : null,
      p_brand: brand && brand.trim() !== "" ? brand.trim() : null,
      p_motorcycle_reference:
        motorcycleReference && motorcycleReference.trim() !== ""
          ? motorcycleReference.trim()
          : null,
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
