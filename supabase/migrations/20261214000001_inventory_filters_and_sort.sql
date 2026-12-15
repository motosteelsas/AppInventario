-- ============================================================================
-- Moto Steel Inventory - Filtros avanzados y ordenamiento en Stock (get_inventory)
-- Soporta:
--   - p_brand: filtro por marca de la moto
--   - p_motorcycle_reference: filtro por referencia de la moto
--   - p_variant_mode: 'all' | 'simple' (producto único) | 'variant' (con variante)
--   - p_sort_by: 'name_asc' | 'name_desc' | 'stock_asc' | 'stock_desc' |
--                'cost_asc' | 'cost_desc' | 'sale_price_asc' | 'sale_price_desc'
-- ============================================================================

DROP FUNCTION IF EXISTS public.get_inventory(UUID, TEXT, INTEGER, INTEGER);
DROP FUNCTION IF EXISTS public.get_inventory(UUID, TEXT, INTEGER, INTEGER, TEXT, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.get_inventory(
    p_warehouse_id UUID DEFAULT NULL,
    p_search TEXT DEFAULT NULL,
    p_limit INTEGER DEFAULT NULL,
    p_offset INTEGER DEFAULT 0,
    p_brand TEXT DEFAULT NULL,
    p_motorcycle_reference TEXT DEFAULT NULL,
    p_variant_mode TEXT DEFAULT 'all',
    p_sort_by TEXT DEFAULT 'name_asc'
)
RETURNS TABLE (
    product_id UUID,
    product_name TEXT,
    product_variant TEXT,
    product_brand TEXT,
    motorcycle_reference TEXT,
    product_description TEXT,
    sale_price NUMERIC,
    warehouse_id UUID,
    warehouse_name TEXT,
    quantity NUMERIC,
    average_cost NUMERIC,
    total_value NUMERIC,
    updated_at TIMESTAMPTZ
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        p.id AS product_id,
        p.name AS product_name,
        p.variant AS product_variant,
        p.brand AS product_brand,
        p.motorcycle_reference AS motorcycle_reference,
        p.description AS product_description,
        p.sale_price AS sale_price,
        w.id AS warehouse_id,
        w.name AS warehouse_name,
        COALESCE(i.quantity, 0) AS quantity,
        COALESCE(i.average_cost, 0) AS average_cost,
        ROUND(COALESCE(i.quantity, 0) * COALESCE(i.average_cost, 0), 2) AS total_value,
        COALESCE(i.updated_at, p.updated_at) AS updated_at
    FROM public.products p
    CROSS JOIN public.warehouses w
    LEFT JOIN public.inventory i ON i.product_id = p.id AND i.warehouse_id = w.id
    WHERE p.is_active = true
      AND w.is_active = true
      AND (p_warehouse_id IS NULL OR w.id = p_warehouse_id)
      AND (
        p_search IS NULL
        OR TRIM(p_search) = ''
        OR p.name ILIKE '%' || TRIM(p_search) || '%'
        OR COALESCE(p.variant, '') ILIKE '%' || TRIM(p_search) || '%'
        OR COALESCE(p.brand, '') ILIKE '%' || TRIM(p_search) || '%'
        OR COALESCE(p.motorcycle_reference, '') ILIKE '%' || TRIM(p_search) || '%'
      )
      AND (
        p_brand IS NULL
        OR TRIM(p_brand) = ''
        OR COALESCE(p.brand, '') ILIKE '%' || TRIM(p_brand) || '%'
      )
      AND (
        p_motorcycle_reference IS NULL
        OR TRIM(p_motorcycle_reference) = ''
        OR COALESCE(p.motorcycle_reference, '') ILIKE '%' || TRIM(p_motorcycle_reference) || '%'
      )
      AND (
        COALESCE(p_variant_mode, 'all') = 'all'
        OR (p_variant_mode = 'simple' AND NULLIF(TRIM(COALESCE(p.variant, '')), '') IS NULL)
        OR (p_variant_mode = 'variant' AND NULLIF(TRIM(COALESCE(p.variant, '')), '') IS NOT NULL)
      )
    ORDER BY
        CASE WHEN p_sort_by = 'stock_asc' THEN COALESCE(i.quantity, 0) END ASC,
        CASE WHEN p_sort_by = 'stock_desc' THEN COALESCE(i.quantity, 0) END DESC,
        CASE WHEN p_sort_by = 'cost_asc' THEN COALESCE(i.average_cost, 0) END ASC,
        CASE WHEN p_sort_by = 'cost_desc' THEN COALESCE(i.average_cost, 0) END DESC,
        CASE WHEN p_sort_by = 'sale_price_asc' THEN COALESCE(p.sale_price, 0) END ASC,
        CASE WHEN p_sort_by = 'sale_price_desc' THEN COALESCE(p.sale_price, 0) END DESC,
        CASE WHEN p_sort_by = 'name_desc' THEN p.name END DESC,
        p.name ASC,
        p.brand ASC NULLS FIRST,
        p.motorcycle_reference ASC NULLS FIRST,
        p.variant ASC NULLS FIRST,
        w.created_at ASC
    LIMIT CASE WHEN p_limit IS NULL THEN NULL ELSE GREATEST(p_limit, 1) END
    OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$$;

GRANT EXECUTE ON FUNCTION public.get_inventory(UUID, TEXT, INTEGER, INTEGER, TEXT, TEXT, TEXT, TEXT) TO authenticated, service_role;

-- Forzar recarga del esquema en PostgREST para reconocer la nueva firma al instante
NOTIFY pgrst, 'reload schema';
