-- ==============================================================================
-- MIGRACIÓN: Papelera de Productos Inactivos y Reactivación de Productos / Usuarios
-- ==============================================================================

-- 1. Consultar productos eliminados lógicamente (Papelera)
-- Roles permitidos: admin, supervisor, warehouse
CREATE OR REPLACE FUNCTION public.get_inactive_products(
    p_search TEXT DEFAULT NULL,
    p_limit INTEGER DEFAULT 40,
    p_offset INTEGER DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    name TEXT,
    variant TEXT,
    brand TEXT,
    motorcycle_reference TEXT,
    description TEXT,
    sale_price NUMERIC,
    updated_at TIMESTAMPTZ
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
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para consultar la papelera de productos';
    END IF;

    v_clean_search := NULLIF(TRIM(COALESCE(p_search, '')), '');

    RETURN QUERY
    SELECT
        p.id,
        p.name,
        p.variant,
        p.brand,
        p.motorcycle_reference,
        p.description,
        p.sale_price,
        p.updated_at
    FROM public.products p
    WHERE p.is_active = false
      AND (
          v_clean_search IS NULL
          OR p.name ILIKE '%' || v_clean_search || '%'
          OR COALESCE(p.variant, '') ILIKE '%' || v_clean_search || '%'
          OR COALESCE(p.brand, '') ILIKE '%' || v_clean_search || '%'
          OR COALESCE(p.motorcycle_reference, '') ILIKE '%' || v_clean_search || '%'
      )
    ORDER BY p.updated_at DESC, p.name ASC
    LIMIT GREATEST(COALESCE(p_limit, 40), 1)
    OFFSET GREATEST(COALESCE(p_offset, 0), 0);
END;
$$;

-- 2. Restaurar (reactivar) un producto eliminado lógicamente
-- Roles permitidos: admin, supervisor, warehouse
CREATE OR REPLACE FUNCTION public.restore_product(
    p_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_product public.products%ROWTYPE;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role IS NULL OR v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para restaurar productos';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = p_id AND is_active = false;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto no encontrado en la papelera o ya está activo';
    END IF;

    BEGIN
        UPDATE public.products
        SET is_active = true,
            updated_at = now()
        WHERE id = p_id;
    EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'Ya existe un producto activo con el mismo nombre, marca, referencia de moto y variación';
    END;

    -- Garantizar filas base en inventario para bodegas activas
    INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
    SELECT p_id, w.id, 0, 0, now()
    FROM public.warehouses w
    WHERE w.is_active = true
    ON CONFLICT (product_id, warehouse_id) DO NOTHING;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (
        v_user_id,
        'RESTORE_PRODUCT',
        'products',
        p_id::TEXT,
        jsonb_build_object('is_active', false),
        jsonb_build_object('is_active', true)
    );

    RETURN true;
END;
$$;

-- 3. Reactivar usuario desactivado (EXCLUSIVO Administrador)
CREATE OR REPLACE FUNCTION public.reactivate_user(
    p_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor_id UUID;
    v_actor_role public.user_role;
    v_target_profile public.profiles%ROWTYPE;
BEGIN
    v_actor_id := auth.uid();
    IF v_actor_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    IF v_actor_id = p_user_id THEN
        RAISE EXCEPTION 'Regla de seguridad violada: no puedes reactivar tu propia cuenta';
    END IF;

    SELECT role INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor_id AND is_active = true;

    IF v_actor_role IS NULL OR v_actor_role != 'admin' THEN
        RAISE EXCEPTION 'Permiso denegado: solo el Administrador puede reactivar usuarios';
    END IF;

    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Usuario no encontrado';
    END IF;

    IF v_target_profile.is_active THEN
        RETURN true;
    END IF;

    UPDATE public.profiles
    SET is_active = true,
        updated_at = now()
    WHERE id = p_user_id;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (
        v_actor_id,
        'REACTIVATE_USER',
        'profiles',
        p_user_id::TEXT,
        jsonb_build_object('is_active', false),
        jsonb_build_object('is_active', true)
    );

    RETURN true;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_inactive_products(TEXT, INTEGER, INTEGER) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.restore_product(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.reactivate_user(UUID) TO authenticated, service_role;
