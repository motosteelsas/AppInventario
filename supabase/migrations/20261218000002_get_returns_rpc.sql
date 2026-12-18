-- ==============================================================================
-- MIGRACIÓN: RPC paginada en servidor para listado y búsqueda de devoluciones
-- ==============================================================================

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS variant TEXT DEFAULT NULL;

CREATE OR REPLACE FUNCTION public.get_returns(
    p_owner TEXT DEFAULT NULL,
    p_platform TEXT DEFAULT NULL,
    p_status TEXT DEFAULT NULL,
    p_search TEXT DEFAULT NULL,
    p_start_date TIMESTAMPTZ DEFAULT NULL,
    p_end_date TIMESTAMPTZ DEFAULT NULL,
    p_limit INTEGER DEFAULT 25,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    return_number INTEGER,
    owner public.return_owner,
    platform public.return_platform,
    status public.return_status,
    condition public.return_condition,
    restocked BOOLEAN,
    movement_id UUID,
    warehouse_id UUID,
    warehouse_name TEXT,
    user_id UUID,
    user_name TEXT,
    reason TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ,
    items JSONB
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_clean_search TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE profiles.id = v_user_id AND is_active = true;

    IF v_user_role IS NULL OR v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para consultar devoluciones';
    END IF;

    v_clean_search := NULLIF(TRIM(COALESCE(p_search, '')), '');

    RETURN QUERY
    SELECT
        r.id,
        r.return_number::INTEGER,
        r.owner,
        r.platform,
        r.status,
        r.condition,
        r.restocked,
        r.movement_id,
        r.warehouse_id,
        COALESCE(w.name, 'Bodega Principal')::TEXT AS warehouse_name,
        r.user_id,
        COALESCE(u.full_name, 'Usuario')::TEXT AS user_name,
        r.reason,
        r.notes,
        r.created_at,
        r.updated_at,
        COALESCE(
            (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'id', ri.id,
                        'product_id', ri.product_id,
                        'product_name', COALESCE(pr.name, 'Producto'),
                        'product_variant', pr.variant,
                        'quantity', ri.quantity
                    )
                    ORDER BY ri.id
                )
                FROM public.return_items ri
                LEFT JOIN public.products pr ON pr.id = ri.product_id
                WHERE ri.return_id = r.id
            ),
            '[]'::jsonb
        ) AS items
    FROM public.returns r
    LEFT JOIN public.warehouses w ON w.id = r.warehouse_id
    LEFT JOIN public.profiles u ON u.id = r.user_id
    WHERE (p_owner IS NULL OR p_owner = 'all' OR r.owner::TEXT = p_owner)
      AND (p_platform IS NULL OR p_platform = 'all' OR r.platform::TEXT = p_platform)
      AND (p_status IS NULL OR p_status = 'all' OR r.status::TEXT = p_status)
      AND (p_start_date IS NULL OR r.created_at >= p_start_date)
      AND (p_end_date IS NULL OR r.created_at <= p_end_date)
      AND (
          v_clean_search IS NULL
          OR ('#dev-' || r.return_number::TEXT) ILIKE '%' || v_clean_search || '%'
          OR r.return_number::TEXT ILIKE '%' || v_clean_search || '%'
          OR r.platform::TEXT ILIKE '%' || v_clean_search || '%'
          OR r.owner::TEXT ILIKE '%' || v_clean_search || '%'
          OR COALESCE(r.reason, '') ILIKE '%' || v_clean_search || '%'
          OR EXISTS (
              SELECT 1
              FROM public.return_items ri2
              JOIN public.products pr2 ON pr2.id = ri2.product_id
              WHERE ri2.return_id = r.id
                AND (
                    pr2.name ILIKE '%' || v_clean_search || '%'
                    OR COALESCE(pr2.variant, '') ILIKE '%' || v_clean_search || '%'
                )
          )
      )
    ORDER BY r.created_at DESC, r.return_number DESC
    LIMIT GREATEST(COALESCE(p_limit, 25), 1)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0);
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_returns(TEXT, TEXT, TEXT, TEXT, TIMESTAMPTZ, TIMESTAMPTZ, INTEGER, INTEGER) TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';
