-- 1. Agregar sale_price a la tabla products
ALTER TABLE public.products 
ADD COLUMN IF NOT EXISTS sale_price NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0);

-- 2. Modificar create_product para aceptar sale_price, initial_cost e initial_quantity
DROP FUNCTION IF EXISTS public.create_product(TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.create_product(
    p_name TEXT,
    p_description TEXT DEFAULT NULL,
    p_sale_price NUMERIC DEFAULT 0,
    p_initial_cost NUMERIC DEFAULT 0,
    p_initial_quantity NUMERIC DEFAULT 0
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
    INSERT INTO public.products (name, description, sale_price, is_active)
    VALUES (TRIM(p_name), TRIM(p_description), v_sale, true)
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

    -- Si se especificó cantidad inicial > 0, crear registro de inventario y movimiento de entrada
    IF v_qty > 0 THEN
        -- Insertar o actualizar registro en inventory
        INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
        VALUES (v_new_product.id, v_warehouse_id, v_qty, v_cost, timezone('America/Bogota', now()))
        ON CONFLICT (product_id, warehouse_id) DO UPDATE
        SET quantity = EXCLUDED.quantity,
            average_cost = EXCLUDED.average_cost,
            updated_at = timezone('America/Bogota', now());

        -- Registrar movimiento inmutable de Entrada Inicial (receipt)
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
            'Stock inicial registrado en la creación del producto',
            'completed'
        )
        RETURNING id INTO v_movement_id;

        -- Registrar detalle del movimiento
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
        -- Inicializar inventario en 0
        INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
        VALUES (v_new_product.id, v_warehouse_id, 0, v_cost, timezone('America/Bogota', now()))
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

-- 3. Actualizar update_product para soportar sale_price
DROP FUNCTION IF EXISTS public.update_product(UUID, TEXT, TEXT);
CREATE OR REPLACE FUNCTION public.update_product(
    p_id UUID,
    p_name TEXT,
    p_description TEXT DEFAULT NULL,
    p_sale_price NUMERIC DEFAULT 0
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

    IF p_sale_price < 0 THEN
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
        description = TRIM(p_description),
        sale_price = COALESCE(p_sale_price, 0),
        updated_at = timezone('America/Bogota', now())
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

-- 4. Actualizar get_inventory para incluir sale_price
DROP FUNCTION IF EXISTS public.get_inventory(UUID, TEXT);
CREATE OR REPLACE FUNCTION public.get_inventory(
    p_warehouse_id UUID DEFAULT NULL,
    p_search TEXT DEFAULT NULL
)
RETURNS TABLE (
    product_id UUID,
    product_name TEXT,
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
      AND (p_search IS NULL OR p.name ILIKE '%' || p_search || '%')
    ORDER BY p.name ASC;
$$;

-- 5. Garantizar permisos de ejecución para usuarios autenticados
GRANT EXECUTE ON FUNCTION public.create_product(TEXT, TEXT, NUMERIC, NUMERIC, NUMERIC) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_product(UUID, TEXT, TEXT, NUMERIC) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_inventory(UUID, TEXT) TO authenticated, service_role;
