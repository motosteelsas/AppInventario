-- ============================================================================
-- Moto Steel Inventory - Punto 1: Marca y Referencia de Moto en Productos
-- Sin campos sku ni min_stock. Incluye índice anti-duplicados y búsqueda trigram.
-- ============================================================================

-- 1. Columnas aditivas en public.products
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS brand TEXT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS motorcycle_reference TEXT DEFAULT NULL;

CREATE INDEX IF NOT EXISTS idx_products_brand
    ON public.products (brand);

CREATE INDEX IF NOT EXISTS idx_products_motorcycle_ref
    ON public.products (motorcycle_reference);

CREATE INDEX IF NOT EXISTS idx_products_brand_trgm
    ON public.products USING gin (COALESCE(brand, '') gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_motorcycle_ref_trgm
    ON public.products USING gin (COALESCE(motorcycle_reference, '') gin_trgm_ops);

-- Índice único parcial para impedir artículos activos duplicados en (nombre + marca + referencia moto + variación)
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_unique_active_identity
    ON public.products (
        LOWER(TRIM(name)),
        LOWER(COALESCE(TRIM(brand), '')),
        LOWER(COALESCE(TRIM(motorcycle_reference), '')),
        LOWER(COALESCE(TRIM(variant), ''))
    )
    WHERE is_active = true;

-- 2. Actualizar create_product para aceptar p_brand y p_motorcycle_reference
DROP FUNCTION IF EXISTS public.create_product(TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS public.create_product(TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.create_product(
    p_name TEXT,
    p_description TEXT DEFAULT NULL,
    p_sale_price NUMERIC DEFAULT 0,
    p_initial_cost NUMERIC DEFAULT 0,
    p_initial_quantity NUMERIC DEFAULT 0,
    p_variant TEXT DEFAULT NULL,
    p_brand TEXT DEFAULT NULL,
    p_motorcycle_reference TEXT DEFAULT NULL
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
    v_brand TEXT;
    v_moto_ref TEXT;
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

    IF TRIM(COALESCE(p_name, '')) = '' THEN
        RAISE EXCEPTION 'El nombre del producto es obligatorio';
    END IF;

    v_variant := NULLIF(TRIM(COALESCE(p_variant, '')), '');
    v_brand := NULLIF(TRIM(COALESCE(p_brand, '')), '');
    v_moto_ref := NULLIF(TRIM(COALESCE(p_motorcycle_reference, '')), '');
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

    -- Insertar Producto validando unicidad de (nombre + marca + referencia moto + variación)
    BEGIN
        INSERT INTO public.products (name, description, variant, brand, motorcycle_reference, sale_price, is_active)
        VALUES (
            TRIM(p_name),
            NULLIF(TRIM(COALESCE(p_description, '')), ''),
            v_variant,
            v_brand,
            v_moto_ref,
            v_sale,
            true
        )
        RETURNING * INTO v_new_product;
    EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'Ya existe un producto activo con el mismo nombre, marca, referencia de moto y variación';
    END;

    -- Obtener la bodega principal activa
    SELECT id INTO v_warehouse_id
    FROM public.warehouses
    WHERE is_active = true
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_warehouse_id IS NULL THEN
        RAISE EXCEPTION 'No hay una bodega activa registrada';
    END IF;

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

-- 3. Actualizar create_product_with_variants para asignar marca y referencia de moto al lote
DROP FUNCTION IF EXISTS public.create_product_with_variants(TEXT, JSONB);
DROP FUNCTION IF EXISTS public.create_product_with_variants(TEXT, JSONB, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.create_product_with_variants(
    p_name TEXT,
    p_variants JSONB,
    p_brand TEXT DEFAULT NULL,
    p_motorcycle_reference TEXT DEFAULT NULL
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
    v_brand TEXT;
    v_moto_ref TEXT;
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

    IF TRIM(COALESCE(p_name, '')) = '' THEN
        RAISE EXCEPTION 'El nombre del producto es obligatorio';
    END IF;

    IF p_variants IS NULL OR jsonb_typeof(p_variants) != 'array' OR jsonb_array_length(p_variants) = 0 THEN
        RAISE EXCEPTION 'Debe agregar al menos una variación para el producto';
    END IF;

    v_brand := NULLIF(TRIM(COALESCE(p_brand, '')), '');
    v_moto_ref := NULLIF(TRIM(COALESCE(p_motorcycle_reference, '')), '');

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

        BEGIN
            INSERT INTO public.products (name, variant, brand, motorcycle_reference, sale_price, is_active)
            VALUES (TRIM(p_name), v_variant, v_brand, v_moto_ref, v_sale, true)
            RETURNING * INTO v_new_product;
        EXCEPTION WHEN unique_violation THEN
            RAISE EXCEPTION 'Ya existe la variación "%" para "%"% %',
                v_variant,
                TRIM(p_name),
                COALESCE(' (' || v_brand || ')', ''),
                COALESCE(' - ' || v_moto_ref, '');
        END;

        INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
        VALUES (v_new_product.id, v_warehouse_id, v_qty, v_cost, now())
        ON CONFLICT (product_id, warehouse_id) DO UPDATE
        SET quantity = EXCLUDED.quantity,
            average_cost = EXCLUDED.average_cost,
            updated_at = now();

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

-- 4. Actualizar update_product para editar brand y motorcycle_reference
DROP FUNCTION IF EXISTS public.update_product(UUID, TEXT, TEXT, NUMERIC, TEXT);
DROP FUNCTION IF EXISTS public.update_product(UUID, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.update_product(
    p_id UUID,
    p_name TEXT,
    p_description TEXT DEFAULT NULL,
    p_sale_price NUMERIC DEFAULT 0,
    p_variant TEXT DEFAULT NULL,
    p_brand TEXT DEFAULT NULL,
    p_motorcycle_reference TEXT DEFAULT NULL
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

    IF TRIM(COALESCE(p_name, '')) = '' THEN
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

    BEGIN
        UPDATE public.products
        SET name = TRIM(p_name),
            description = NULLIF(TRIM(COALESCE(p_description, '')), ''),
            variant = NULLIF(TRIM(COALESCE(p_variant, '')), ''),
            brand = NULLIF(TRIM(COALESCE(p_brand, '')), ''),
            motorcycle_reference = NULLIF(TRIM(COALESCE(p_motorcycle_reference, '')), ''),
            sale_price = COALESCE(p_sale_price, 0),
            updated_at = now()
        WHERE id = p_id
        RETURNING * INTO v_new_product;
    EXCEPTION WHEN unique_violation THEN
        RAISE EXCEPTION 'Ya existe otro producto activo con el mismo nombre, marca, referencia de moto y variación';
    END;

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

-- 5. Actualizar get_inventory para devolver product_brand y motorcycle_reference y buscar por ambos
DROP FUNCTION IF EXISTS public.get_inventory(UUID, TEXT, INTEGER, INTEGER);

CREATE OR REPLACE FUNCTION public.get_inventory(
    p_warehouse_id UUID DEFAULT NULL,
    p_search TEXT DEFAULT NULL,
    p_limit INTEGER DEFAULT NULL,
    p_offset INTEGER DEFAULT 0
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
    ORDER BY p.name ASC, p.brand ASC NULLS FIRST, p.motorcycle_reference ASC NULLS FIRST, p.variant ASC NULLS FIRST, w.created_at ASC
    LIMIT CASE WHEN p_limit IS NULL THEN NULL ELSE GREATEST(p_limit, 1) END
    OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$$;

GRANT EXECUTE ON FUNCTION public.create_product(TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC, TEXT, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_product_with_variants(TEXT, JSONB, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_product(UUID, TEXT, TEXT, NUMERIC, TEXT, TEXT, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_inventory(UUID, TEXT, INTEGER, INTEGER) TO authenticated, service_role;
