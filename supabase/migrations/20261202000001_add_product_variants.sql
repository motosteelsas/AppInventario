-- ==============================================================================
-- MIGRACIÓN: Soporte de Variaciones de Productos (ej: Cromada, Negra, Negro-Azul)
-- ==============================================================================

-- 1. Agregar columna variant a public.products (nullable para productos simples)
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS variant TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_products_variant ON public.products(variant);

-- 2. Actualizar create_product para aceptar p_variant opcional
DROP FUNCTION IF EXISTS public.create_product(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.create_product(TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC);

CREATE OR REPLACE FUNCTION public.create_product(
    p_name TEXT,
    p_description TEXT DEFAULT NULL,
    p_sale_price NUMERIC DEFAULT 0,
    p_initial_cost NUMERIC DEFAULT 0,
    p_initial_quantity NUMERIC DEFAULT 0,
    p_variant TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_new_product public.products%ROWTYPE;
    v_warehouse_id UUID;
    v_movement_id UUID;
    v_cost NUMERIC(16, 4);
    v_qty NUMERIC(14, 4);
    v_sale NUMERIC(16, 2);
    v_variant TEXT;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role IS NULL THEN
        RAISE EXCEPTION 'Usuario inactivo o no autorizado';
    END IF;

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no puede crear productos', v_user_role;
    END IF;

    IF TRIM(p_name) IS NULL OR TRIM(p_name) = '' THEN
        RAISE EXCEPTION 'El nombre del producto es obligatorio';
    END IF;

    v_variant := NULLIF(TRIM(COALESCE(p_variant, '')), '');
    v_sale := COALESCE(p_sale_price, 0);
    v_cost := COALESCE(p_initial_cost, 0);
    v_qty := COALESCE(p_initial_quantity, 0);

    IF v_sale < 0 THEN
        RAISE EXCEPTION 'El precio de venta no puede ser negativo';
    END IF;
    IF v_cost < 0 THEN
        RAISE EXCEPTION 'El costo no puede ser negativo';
    END IF;
    IF v_qty < 0 THEN
        RAISE EXCEPTION 'La cantidad inicial no puede ser negativa';
    END IF;

    -- Insertar Producto
    INSERT INTO public.products (name, description, variant, sale_price, is_active)
    VALUES (TRIM(p_name), NULLIF(TRIM(COALESCE(p_description, '')), ''), v_variant, v_sale, true)
    RETURNING * INTO v_new_product;

    -- Obtener la bodega principal activa
    SELECT id INTO v_warehouse_id
    FROM public.warehouses
    WHERE is_active = true
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_warehouse_id IS NULL THEN
        RAISE EXCEPTION 'No hay una bodega activa registrada';
    END IF;

    -- Registrar inventario inicial y movimiento si v_qty > 0
    IF v_qty > 0 THEN
        INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
        VALUES (v_new_product.id, v_warehouse_id, v_qty, v_cost, now())
        ON CONFLICT (product_id, warehouse_id) DO UPDATE
        SET quantity = EXCLUDED.quantity,
            average_cost = EXCLUDED.average_cost,
            updated_at = now();

        INSERT INTO public.inventory_movements (
            movement_type,
            warehouse_id,
            user_id,
            reference,
            notes,
            status
        )
        VALUES (
            'receipt',
            v_warehouse_id,
            v_user_id,
            'INVENTARIO_INICIAL',
            CASE
                WHEN v_variant IS NOT NULL THEN 'Stock inicial registrado en la creación del producto (' || v_variant || ')'
                ELSE 'Stock inicial registrado en la creación del producto'
            END,
            'completed'
        )
        RETURNING id INTO v_movement_id;

        INSERT INTO public.inventory_movement_items (
            movement_id,
            product_id,
            quantity,
            unit_cost,
            total_cost
        )
        VALUES (
            v_movement_id,
            v_new_product.id,
            v_qty,
            v_cost,
            ROUND(v_qty * v_cost, 4)
        );
    ELSE
        INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
        VALUES (v_new_product.id, v_warehouse_id, 0, v_cost, now())
        ON CONFLICT (product_id, warehouse_id) DO NOTHING;
    END IF;

    -- Auditoría
    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, new_values)
    VALUES (
        v_user_id,
        'CREATE_PRODUCT',
        'products',
        v_new_product.id::TEXT,
        to_jsonb(v_new_product) || jsonb_build_object(
            'initial_quantity', v_qty,
            'initial_cost', v_cost
        )
    );

    RETURN to_jsonb(v_new_product);
END;
$$;

-- 3. Nueva RPC atómica: create_product_with_variants (crea múltiples variaciones en una sola transacción)
CREATE OR REPLACE FUNCTION public.create_product_with_variants(
    p_name TEXT,
    p_variants JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_warehouse_id UUID;
    v_movement_id UUID := NULL;
    v_item JSONB;
    v_variant TEXT;
    v_cost NUMERIC(16, 4);
    v_sale NUMERIC(16, 2);
    v_qty NUMERIC(14, 4);
    v_new_product public.products%ROWTYPE;
    v_created JSONB := '[]'::jsonb;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role IS NULL THEN
        RAISE EXCEPTION 'Usuario inactivo o no autorizado';
    END IF;

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no puede crear productos', v_user_role;
    END IF;

    IF TRIM(p_name) IS NULL OR TRIM(p_name) = '' THEN
        RAISE EXCEPTION 'El nombre del producto es obligatorio';
    END IF;

    IF p_variants IS NULL OR jsonb_typeof(p_variants) != 'array' OR jsonb_array_length(p_variants) = 0 THEN
        RAISE EXCEPTION 'Debe agregar al menos una variación para el producto';
    END IF;

    -- Obtener la bodega principal activa
    SELECT id INTO v_warehouse_id
    FROM public.warehouses
    WHERE is_active = true
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_warehouse_id IS NULL THEN
        RAISE EXCEPTION 'No hay una bodega activa registrada';
    END IF;

    FOR v_item IN SELECT * FROM jsonb_array_elements(p_variants)
    LOOP
        v_variant := NULLIF(TRIM(COALESCE(v_item->>'variant', '')), '');
        v_cost := COALESCE((v_item->>'initial_cost')::NUMERIC, 0);
        v_sale := COALESCE((v_item->>'sale_price')::NUMERIC, 0);
        v_qty := COALESCE((v_item->>'initial_quantity')::NUMERIC, 0);

        IF v_variant IS NULL THEN
            RAISE EXCEPTION 'Cada variación debe tener un nombre (ej: Cromada, Negra, Negro-Azul)';
        END IF;
        IF v_cost < 0 OR v_sale < 0 OR v_qty < 0 THEN
            RAISE EXCEPTION 'Los valores de costo, precio de venta y cantidad no pueden ser negativos en la variación %', v_variant;
        END IF;

        -- Insertar la variación como producto rastreable
        INSERT INTO public.products (name, variant, sale_price, is_active)
        VALUES (TRIM(p_name), v_variant, v_sale, true)
        RETURNING * INTO v_new_product;

        -- Inicializar registro en inventory
        INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
        VALUES (v_new_product.id, v_warehouse_id, v_qty, v_cost, now())
        ON CONFLICT (product_id, warehouse_id) DO UPDATE
        SET quantity = EXCLUDED.quantity,
            average_cost = EXCLUDED.average_cost,
            updated_at = now();

        -- Si tiene stock inicial > 0, registrar en un único movimiento consolidado de entrada inicial
        IF v_qty > 0 THEN
            IF v_movement_id IS NULL THEN
                INSERT INTO public.inventory_movements (
                    movement_type,
                    warehouse_id,
                    user_id,
                    reference,
                    notes,
                    status
                )
                VALUES (
                    'receipt',
                    v_warehouse_id,
                    v_user_id,
                    'INVENTARIO_INICIAL',
                    'Stock inicial registrado en la creación de variaciones para ' || TRIM(p_name),
                    'completed'
                )
                RETURNING id INTO v_movement_id;
            END IF;

            INSERT INTO public.inventory_movement_items (
                movement_id,
                product_id,
                quantity,
                unit_cost,
                total_cost
            )
            VALUES (
                v_movement_id,
                v_new_product.id,
                v_qty,
                v_cost,
                ROUND(v_qty * v_cost, 4)
            );
        END IF;

        -- Auditoría individual por variación creada
        INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, new_values)
        VALUES (
            v_user_id,
            'CREATE_PRODUCT',
            'products',
            v_new_product.id::TEXT,
            to_jsonb(v_new_product) || jsonb_build_object(
                'initial_quantity', v_qty,
                'initial_cost', v_cost
            )
        );

        v_created := v_created || jsonb_build_array(to_jsonb(v_new_product));
    END LOOP;

    RETURN v_created;
END;
$$;

-- 4. Actualizar update_product para soportar variant y sale_price
DROP FUNCTION IF EXISTS public.update_product(UUID, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.update_product(UUID, TEXT, TEXT, NUMERIC);

CREATE OR REPLACE FUNCTION public.update_product(
    p_id UUID,
    p_name TEXT,
    p_description TEXT DEFAULT NULL,
    p_sale_price NUMERIC DEFAULT 0,
    p_variant TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_old_product public.products%ROWTYPE;
    v_new_product public.products%ROWTYPE;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role != 'admin' THEN
        RAISE EXCEPTION 'Permiso denegado: solo el Administrador puede modificar datos generales de productos';
    END IF;

    IF TRIM(p_name) IS NULL OR TRIM(p_name) = '' THEN
        RAISE EXCEPTION 'El nombre del producto es obligatorio';
    END IF;

    IF COALESCE(p_sale_price, 0) < 0 THEN
        RAISE EXCEPTION 'El precio de venta no puede ser negativo';
    END IF;

    SELECT * INTO v_old_product
    FROM public.products
    WHERE id = p_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto no encontrado';
    END IF;

    UPDATE public.products
    SET name = TRIM(p_name),
        description = NULLIF(TRIM(COALESCE(p_description, '')), ''),
        variant = NULLIF(TRIM(COALESCE(p_variant, '')), ''),
        sale_price = COALESCE(p_sale_price, 0),
        updated_at = now()
    WHERE id = p_id
    RETURNING * INTO v_new_product;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (
        v_user_id,
        'UPDATE_PRODUCT',
        'products',
        p_id::TEXT,
        to_jsonb(v_old_product),
        to_jsonb(v_new_product)
    );

    RETURN to_jsonb(v_new_product);
END;
$$;

-- 5. Actualizar get_inventory para devolver product_variant y buscar también por variación
DROP FUNCTION IF EXISTS public.get_inventory(UUID, TEXT);

CREATE OR REPLACE FUNCTION public.get_inventory(
    p_warehouse_id UUID DEFAULT NULL,
    p_search TEXT DEFAULT NULL
)
RETURNS TABLE (
    product_id UUID,
    product_name TEXT,
    product_variant TEXT,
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
        OR p.name ILIKE '%' || p_search || '%'
        OR COALESCE(p.variant, '') ILIKE '%' || p_search || '%'
      )
    ORDER BY p.name ASC, p.variant ASC NULLS FIRST;
$$;

-- 6. Garantizar permisos de ejecución
GRANT EXECUTE ON FUNCTION public.create_product(TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_product_with_variants(TEXT, JSONB) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_product(UUID, TEXT, TEXT, NUMERIC, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_inventory(UUID, TEXT) TO authenticated, service_role;
