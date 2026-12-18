-- ==============================================================================
-- MIGRACIÓN: Ajuste integral de permisos RBAC (Admin, Supervisor y Bodega)
--
-- Reglas oficiales:
-- 1. Administrador (admin): ve todo, edita y elimina todo.
-- 2. Supervisor (supervisor): ve todo y edita todo (productos, inventario,
--    movimientos, traslados, bodegas, devoluciones) EXCEPTO usuarios (solo ver)
--    y NO puede eliminar (ni productos, ni anular movimientos, ni desactivar usuarios).
-- 3. Personal de Bodega (warehouse): únicamente accede a Productos, Movimientos,
--    Stock y Devoluciones; en esos módulos puede hacer todo (crear, editar,
--    eliminar productos, registrar/anular movimientos, traslados, devoluciones).
-- ==============================================================================

-- 1. create_product: admin, supervisor, warehouse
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

    IF v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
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

-- 2. create_product_with_variants: admin, supervisor, warehouse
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

    IF v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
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

-- 3. update_product: admin, supervisor, warehouse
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

    IF v_user_role IS NULL OR v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para modificar productos';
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

-- 4. delete_product: admin, warehouse (supervisor NO puede eliminar)
CREATE OR REPLACE FUNCTION public.delete_product(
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

    IF v_user_role IS NULL OR v_user_role NOT IN ('admin', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no puede eliminar productos', v_user_role;
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = p_id AND is_active = true;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto no encontrado o ya inactivo';
    END IF;

    UPDATE public.products
    SET is_active = false,
        updated_at = now()
    WHERE id = p_id;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (
        v_user_id,
        'LOGICAL_DELETE_PRODUCT',
        'products',
        p_id::TEXT,
        jsonb_build_object('is_active', true),
        jsonb_build_object('is_active', false)
    );

    RETURN true;
END;
$$;

-- 5. create_inventory_movement: admin, supervisor, warehouse
CREATE OR REPLACE FUNCTION public.create_inventory_movement(
    p_movement_type public.movement_type,
    p_warehouse_id UUID,
    p_reference TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_idempotency_key TEXT DEFAULT NULL,
    p_items JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_movement_id UUID;
    v_movement_number BIGINT;
    v_existing_movement RECORD;
    v_item RECORD;
    v_product RECORD;
    v_inv RECORD;
    v_qty NUMERIC(14, 4);
    v_unit_cost NUMERIC(16, 4);
    v_total_cost NUMERIC(16, 4);
    v_new_qty NUMERIC(14, 4);
    v_new_avg_cost NUMERIC(16, 4);
    v_product_ids UUID[];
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

    IF v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no tiene autorización para registrar movimientos de inventario', v_user_role;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.warehouses WHERE id = p_warehouse_id AND is_active = true) THEN
        RAISE EXCEPTION 'Bodega no encontrada o inactiva';
    END IF;

    IF p_idempotency_key IS NOT NULL AND TRIM(p_idempotency_key) <> '' THEN
        SELECT id, movement_number INTO v_existing_movement
        FROM public.inventory_movements
        WHERE idempotency_key = TRIM(p_idempotency_key);

        IF FOUND THEN
            RETURN jsonb_build_object(
                'movement_id', v_existing_movement.id,
                'movement_number', v_existing_movement.movement_number,
                'is_duplicate', true
            );
        END IF;
    END IF;

    IF jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'El movimiento debe incluir al menos un producto';
    END IF;

    IF p_movement_type IN ('adjustment_in', 'adjustment_out') THEN
        IF p_notes IS NULL OR TRIM(p_notes) = '' THEN
            RAISE EXCEPTION 'Los ajustes de inventario requieren una justificación obligatoria en las notas';
        END IF;
    END IF;

    SELECT array_agg(DISTINCT (item->>'product_id')::UUID ORDER BY (item->>'product_id')::UUID)
    INTO v_product_ids
    FROM jsonb_array_elements(p_items) AS item;

    PERFORM 1
    FROM public.products
    WHERE id = ANY(v_product_ids) AND is_active = true
    ORDER BY id
    FOR UPDATE;

    IF (SELECT count(*) FROM public.products WHERE id = ANY(v_product_ids) AND is_active = true) != array_length(v_product_ids, 1) THEN
        RAISE EXCEPTION 'Uno o más productos no existen o están inactivos/eliminados';
    END IF;

    INSERT INTO public.inventory_movements (
        movement_type,
        warehouse_id,
        user_id,
        reference,
        notes,
        idempotency_key,
        status
    )
    VALUES (
        p_movement_type,
        p_warehouse_id,
        v_user_id,
        TRIM(p_reference),
        TRIM(p_notes),
        NULLIF(TRIM(p_idempotency_key), ''),
        'completed'
    )
    RETURNING id, movement_number INTO v_movement_id, v_movement_number;

    FOR v_item IN SELECT * FROM jsonb_to_recordset(p_items) AS x(
        product_id UUID,
        quantity NUMERIC,
        unit_cost NUMERIC
    )
    LOOP
        v_qty := v_item.quantity;
        IF v_qty IS NULL OR v_qty <= 0 THEN
            RAISE EXCEPTION 'La cantidad debe ser mayor a 0 para cada producto';
        END IF;

        SELECT * INTO v_inv
        FROM public.inventory
        WHERE product_id = v_item.product_id AND warehouse_id = p_warehouse_id
        FOR UPDATE;

        IF NOT FOUND THEN
            INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
            VALUES (v_item.product_id, p_warehouse_id, 0, 0)
            RETURNING * INTO v_inv;
        END IF;

        CASE p_movement_type
            WHEN 'receipt' THEN
                v_unit_cost := COALESCE(v_item.unit_cost, 0);
                IF v_unit_cost < 0 THEN
                    RAISE EXCEPTION 'El costo unitario de entrada no puede ser negativo';
                END IF;

                v_new_qty := v_inv.quantity + v_qty;
                IF v_new_qty > 0 THEN
                    v_new_avg_cost := ROUND(
                        (((v_inv.quantity * v_inv.average_cost) + (v_qty * v_unit_cost)) / v_new_qty),
                        4
                    );
                ELSE
                    v_new_avg_cost := 0;
                END IF;
                v_total_cost := ROUND(v_qty * v_unit_cost, 4);

            WHEN 'adjustment_in' THEN
                v_unit_cost := COALESCE(v_item.unit_cost, v_inv.average_cost);
                IF v_unit_cost < 0 THEN
                    RAISE EXCEPTION 'El costo unitario para ajuste positivo no puede ser negativo';
                END IF;

                v_new_qty := v_inv.quantity + v_qty;
                IF v_new_qty > 0 THEN
                    v_new_avg_cost := ROUND(
                        (((v_inv.quantity * v_inv.average_cost) + (v_qty * v_unit_cost)) / v_new_qty),
                        4
                    );
                ELSE
                    v_new_avg_cost := 0;
                END IF;
                v_total_cost := ROUND(v_qty * v_unit_cost, 4);

            WHEN 'issue' THEN
                IF v_inv.quantity < v_qty THEN
                    RAISE EXCEPTION 'Existencias insuficientes para el producto %. Disponibles: %, Solicitadas: %',
                        v_item.product_id, v_inv.quantity, v_qty;
                END IF;

                v_new_qty := v_inv.quantity - v_qty;
                v_unit_cost := v_inv.average_cost;
                v_new_avg_cost := v_inv.average_cost;
                v_total_cost := ROUND(v_qty * v_unit_cost, 4);

            WHEN 'adjustment_out' THEN
                IF v_inv.quantity < v_qty THEN
                    RAISE EXCEPTION 'Existencias insuficientes para ajuste negativo en producto %. Disponibles: %, Solicitadas: %',
                        v_item.product_id, v_inv.quantity, v_qty;
                END IF;

                v_new_qty := v_inv.quantity - v_qty;
                v_unit_cost := v_inv.average_cost;
                v_new_avg_cost := v_inv.average_cost;
                v_total_cost := ROUND(v_qty * v_unit_cost, 4);
        END CASE;

        UPDATE public.inventory
        SET quantity = v_new_qty,
            average_cost = v_new_avg_cost,
            updated_at = now()
        WHERE id = v_inv.id;

        INSERT INTO public.inventory_movement_items (
            movement_id,
            product_id,
            quantity,
            unit_cost,
            total_cost
        )
        VALUES (
            v_movement_id,
            v_item.product_id,
            v_qty,
            v_unit_cost,
            v_total_cost
        );
    END LOOP;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, new_values)
    VALUES (
        v_user_id,
        'CREATE_MOVEMENT',
        'inventory_movements',
        v_movement_id::TEXT,
        jsonb_build_object(
            'movement_number', v_movement_number,
            'movement_type', p_movement_type,
            'warehouse_id', p_warehouse_id,
            'items_count', jsonb_array_length(p_items)
        )
    );

    RETURN jsonb_build_object(
        'movement_id', v_movement_id,
        'movement_number', v_movement_number,
        'is_duplicate', false
    );
END;
$$;

-- 6. cancel_inventory_movement: admin, warehouse (supervisor NO puede anular/eliminar)
CREATE OR REPLACE FUNCTION public.cancel_inventory_movement(
    p_movement_id UUID,
    p_reason TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_clean_reason TEXT;
    v_mov public.inventory_movements%ROWTYPE;
    v_reversal_type public.movement_type;
    v_reversal_id UUID;
    v_reversal_number BIGINT;
    v_item RECORD;
    v_inv public.inventory%ROWTYPE;
    v_product_name TEXT;
    v_new_qty NUMERIC(14, 4);
    v_new_avg_cost NUMERIC(16, 4);
    v_prev_value NUMERIC(20, 4);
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
        RAISE EXCEPTION 'Permiso denegado: el rol % no puede anular movimientos de inventario', v_user_role;
    END IF;

    v_clean_reason := NULLIF(TRIM(COALESCE(p_reason, '')), '');
    IF v_clean_reason IS NULL OR LENGTH(v_clean_reason) < 3 THEN
        RAISE EXCEPTION 'Debe indicar un motivo obligatorio (mínimo 3 caracteres) para anular el movimiento';
    END IF;

    SELECT * INTO v_mov
    FROM public.inventory_movements
    WHERE id = p_movement_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Movimiento no encontrado';
    END IF;

    IF v_mov.status = 'cancelled' THEN
        RAISE EXCEPTION 'El movimiento #% ya fue anulado anteriormente', v_mov.movement_number;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.inventory_movement_items WHERE movement_id = p_movement_id) THEN
        RAISE EXCEPTION 'El movimiento #% no tiene productos asociados para revertir', v_mov.movement_number;
    END IF;

    IF v_mov.movement_type IN ('receipt', 'adjustment_in') THEN
        v_reversal_type := 'adjustment_out';
    ELSE
        v_reversal_type := 'adjustment_in';
    END IF;

    PERFORM 1
    FROM public.products
    WHERE id IN (
        SELECT DISTINCT product_id
        FROM public.inventory_movement_items
        WHERE movement_id = p_movement_id
    )
    ORDER BY id
    FOR UPDATE;

    INSERT INTO public.inventory_movements (
        movement_type,
        warehouse_id,
        user_id,
        reference,
        notes,
        status,
        related_movement_id
    )
    VALUES (
        v_reversal_type,
        v_mov.warehouse_id,
        v_user_id,
        'ANULACION #' || v_mov.movement_number,
        'Anulación de movimiento #' || v_mov.movement_number || ': ' || v_clean_reason,
        'completed',
        v_mov.id
    )
    RETURNING id, movement_number INTO v_reversal_id, v_reversal_number;

    FOR v_item IN
        SELECT mi.product_id, mi.quantity, mi.unit_cost, mi.total_cost, p.name AS product_name
        FROM public.inventory_movement_items mi
        JOIN public.products p ON p.id = mi.product_id
        WHERE mi.movement_id = p_movement_id
        ORDER BY mi.product_id ASC
    LOOP
        v_product_name := v_item.product_name;

        SELECT * INTO v_inv
        FROM public.inventory
        WHERE product_id = v_item.product_id AND warehouse_id = v_mov.warehouse_id
        FOR UPDATE;

        IF NOT FOUND THEN
            INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
            VALUES (v_item.product_id, v_mov.warehouse_id, 0, 0)
            RETURNING * INTO v_inv;
        END IF;

        IF v_mov.movement_type IN ('receipt', 'adjustment_in') THEN
            IF v_inv.quantity < v_item.quantity THEN
                RAISE EXCEPTION 'No es posible anular el movimiento #%: stock insuficiente para revertir "%" (disponible: %, requerido: %)',
                    v_mov.movement_number, v_product_name, v_inv.quantity, v_item.quantity;
            END IF;

            v_new_qty := v_inv.quantity - v_item.quantity;
            IF v_new_qty = 0 THEN
                v_new_avg_cost := 0;
            ELSE
                v_prev_value := (v_inv.quantity * v_inv.average_cost) - (v_item.quantity * v_item.unit_cost);
                v_new_avg_cost := ROUND(GREATEST(v_prev_value, 0) / v_new_qty, 4);
            END IF;
        ELSE
            v_new_qty := v_inv.quantity + v_item.quantity;
            IF v_new_qty > 0 THEN
                v_new_avg_cost := ROUND(
                    ((v_inv.quantity * v_inv.average_cost) + (v_item.quantity * v_item.unit_cost)) / v_new_qty,
                    4
                );
            ELSE
                v_new_avg_cost := 0;
            END IF;
        END IF;

        UPDATE public.inventory
        SET quantity = v_new_qty,
            average_cost = v_new_avg_cost,
            updated_at = now()
        WHERE id = v_inv.id;

        INSERT INTO public.inventory_movement_items (
            movement_id,
            product_id,
            quantity,
            unit_cost,
            total_cost
        )
        VALUES (
            v_reversal_id,
            v_item.product_id,
            v_item.quantity,
            v_item.unit_cost,
            v_item.total_cost
        );
    END LOOP;

    UPDATE public.inventory_movements
    SET status = 'cancelled',
        cancelled_by = v_user_id,
        cancelled_at = now(),
        cancellation_reason = v_clean_reason,
        related_movement_id = COALESCE(related_movement_id, v_reversal_id)
    WHERE id = p_movement_id;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (
        v_user_id,
        'CANCEL_MOVEMENT',
        'inventory_movements',
        p_movement_id::TEXT,
        jsonb_build_object(
            'status', v_mov.status,
            'movement_number', v_mov.movement_number,
            'movement_type', v_mov.movement_type
        ),
        jsonb_build_object(
            'status', 'cancelled',
            'reason', v_clean_reason,
            'reversal_movement_id', v_reversal_id,
            'reversal_movement_number', v_reversal_number
        )
    );

    RETURN jsonb_build_object(
        'cancelled_movement_id', p_movement_id,
        'cancelled_movement_number', v_mov.movement_number,
        'reversal_movement_id', v_reversal_id,
        'reversal_movement_number', v_reversal_number,
        'status', 'cancelled'
    );
END;
$$;

-- 7. transfer_inventory: admin, supervisor, warehouse
CREATE OR REPLACE FUNCTION public.transfer_inventory(
    p_from_warehouse_id UUID,
    p_to_warehouse_id UUID,
    p_reference TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_idempotency_key TEXT DEFAULT NULL,
    p_items JSONB DEFAULT '[]'::JSONB
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_clean_idem TEXT;
    v_existing_out RECORD;
    v_product_ids UUID[];
    v_out_id UUID;
    v_out_number BIGINT;
    v_in_id UUID;
    v_in_number BIGINT;
    v_item RECORD;
    v_from_inv public.inventory%ROWTYPE;
    v_to_inv public.inventory%ROWTYPE;
    v_product_name TEXT;
    v_qty NUMERIC(14, 4);
    v_unit_cost NUMERIC(16, 4);
    v_total_cost NUMERIC(16, 4);
    v_to_new_qty NUMERIC(14, 4);
    v_to_new_avg_cost NUMERIC(16, 4);
    v_from_name TEXT;
    v_to_name TEXT;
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

    IF v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no tiene autorización para trasladar inventario', v_user_role;
    END IF;

    IF p_from_warehouse_id IS NULL OR p_to_warehouse_id IS NULL THEN
        RAISE EXCEPTION 'Debe seleccionar bodega origen y bodega destino';
    END IF;

    IF p_from_warehouse_id = p_to_warehouse_id THEN
        RAISE EXCEPTION 'La bodega origen y la bodega destino deben ser diferentes';
    END IF;

    v_clean_idem := NULLIF(TRIM(COALESCE(p_idempotency_key, '')), '');
    IF v_clean_idem IS NOT NULL THEN
        SELECT id, movement_number, related_movement_id INTO v_existing_out
        FROM public.inventory_movements
        WHERE idempotency_key = v_clean_idem || ':OUT';

        IF FOUND THEN
            RETURN jsonb_build_object(
                'out_movement_id', v_existing_out.id,
                'out_movement_number', v_existing_out.movement_number,
                'in_movement_id', v_existing_out.related_movement_id,
                'is_duplicate', true
            );
        END IF;
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) != 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'El traslado debe incluir al menos un producto';
    END IF;

    PERFORM 1
    FROM public.warehouses
    WHERE id IN (p_from_warehouse_id, p_to_warehouse_id) AND is_active = true
    ORDER BY id
    FOR UPDATE;

    SELECT name INTO v_from_name FROM public.warehouses WHERE id = p_from_warehouse_id AND is_active = true;
    SELECT name INTO v_to_name FROM public.warehouses WHERE id = p_to_warehouse_id AND is_active = true;

    IF v_from_name IS NULL THEN
        RAISE EXCEPTION 'La bodega origen no existe o está inactiva';
    END IF;
    IF v_to_name IS NULL THEN
        RAISE EXCEPTION 'La bodega destino no existe o está inactiva';
    END IF;

    SELECT array_agg(DISTINCT (item->>'product_id')::UUID ORDER BY (item->>'product_id')::UUID)
    INTO v_product_ids
    FROM jsonb_array_elements(p_items) AS item;

    IF array_length(v_product_ids, 1) != jsonb_array_length(p_items) THEN
        RAISE EXCEPTION 'No incluya el mismo producto duplicado en un mismo traslado';
    END IF;

    PERFORM 1
    FROM public.products
    WHERE id = ANY(v_product_ids) AND is_active = true
    ORDER BY id
    FOR UPDATE;

    IF (SELECT count(*) FROM public.products WHERE id = ANY(v_product_ids) AND is_active = true) != array_length(v_product_ids, 1) THEN
        RAISE EXCEPTION 'Uno o más productos no existen o están inactivos/eliminados';
    END IF;

    INSERT INTO public.inventory_movements (
        movement_type,
        warehouse_id,
        user_id,
        reference,
        notes,
        idempotency_key,
        status
    )
    VALUES (
        'issue',
        p_from_warehouse_id,
        v_user_id,
        COALESCE(NULLIF(TRIM(COALESCE(p_reference, '')), ''), 'TRASLADO_SALIDA'),
        'Traslado hacia ' || v_to_name || COALESCE(' - ' || NULLIF(TRIM(COALESCE(p_notes, '')), ''), ''),
        CASE WHEN v_clean_idem IS NOT NULL THEN v_clean_idem || ':OUT' ELSE NULL END,
        'completed'
    )
    RETURNING id, movement_number INTO v_out_id, v_out_number;

    INSERT INTO public.inventory_movements (
        movement_type,
        warehouse_id,
        user_id,
        reference,
        notes,
        idempotency_key,
        status,
        related_movement_id
    )
    VALUES (
        'receipt',
        p_to_warehouse_id,
        v_user_id,
        COALESCE(NULLIF(TRIM(COALESCE(p_reference, '')), ''), 'TRASLADO_ENTRADA #' || v_out_number),
        'Traslado desde ' || v_from_name || COALESCE(' - ' || NULLIF(TRIM(COALESCE(p_notes, '')), ''), ''),
        CASE WHEN v_clean_idem IS NOT NULL THEN v_clean_idem || ':IN' ELSE NULL END,
        'completed',
        v_out_id
    )
    RETURNING id, movement_number INTO v_in_id, v_in_number;

    UPDATE public.inventory_movements
    SET related_movement_id = v_in_id
    WHERE id = v_out_id;

    FOR v_item IN
        SELECT x.product_id, x.quantity, p.name AS product_name
        FROM jsonb_to_recordset(p_items) AS x(product_id UUID, quantity NUMERIC)
        JOIN public.products p ON p.id = x.product_id
        ORDER BY x.product_id ASC
    LOOP
        v_qty := v_item.quantity;
        v_product_name := v_item.product_name;

        IF v_qty IS NULL OR v_qty <= 0 THEN
            RAISE EXCEPTION 'La cantidad a trasladar debe ser mayor a 0 para %', v_product_name;
        END IF;

        INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
        VALUES (v_item.product_id, p_from_warehouse_id, 0, 0)
        ON CONFLICT (product_id, warehouse_id) DO NOTHING;

        INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
        VALUES (v_item.product_id, p_to_warehouse_id, 0, 0)
        ON CONFLICT (product_id, warehouse_id) DO NOTHING;

        IF p_from_warehouse_id < p_to_warehouse_id THEN
            SELECT * INTO v_from_inv FROM public.inventory
            WHERE product_id = v_item.product_id AND warehouse_id = p_from_warehouse_id FOR UPDATE;
            SELECT * INTO v_to_inv FROM public.inventory
            WHERE product_id = v_item.product_id AND warehouse_id = p_to_warehouse_id FOR UPDATE;
        ELSE
            SELECT * INTO v_to_inv FROM public.inventory
            WHERE product_id = v_item.product_id AND warehouse_id = p_to_warehouse_id FOR UPDATE;
            SELECT * INTO v_from_inv FROM public.inventory
            WHERE product_id = v_item.product_id AND warehouse_id = p_from_warehouse_id FOR UPDATE;
        END IF;

        IF v_from_inv.quantity < v_qty THEN
            RAISE EXCEPTION 'Stock insuficiente en bodega origen (%) para "%": disponible %, solicitado %',
                v_from_name, v_product_name, v_from_inv.quantity, v_qty;
        END IF;

        v_unit_cost := v_from_inv.average_cost;
        v_total_cost := ROUND(v_qty * v_unit_cost, 4);

        UPDATE public.inventory
        SET quantity = v_from_inv.quantity - v_qty,
            updated_at = now()
        WHERE id = v_from_inv.id;

        v_to_new_qty := v_to_inv.quantity + v_qty;
        IF v_to_new_qty > 0 THEN
            v_to_new_avg_cost := ROUND(
                ((v_to_inv.quantity * v_to_inv.average_cost) + (v_qty * v_unit_cost)) / v_to_new_qty,
                4
            );
        ELSE
            v_to_new_avg_cost := 0;
        END IF;

        UPDATE public.inventory
        SET quantity = v_to_new_qty,
            average_cost = v_to_new_avg_cost,
            updated_at = now()
        WHERE id = v_to_inv.id;

        INSERT INTO public.inventory_movement_items (movement_id, product_id, quantity, unit_cost, total_cost)
        VALUES (v_out_id, v_item.product_id, v_qty, v_unit_cost, v_total_cost);

        INSERT INTO public.inventory_movement_items (movement_id, product_id, quantity, unit_cost, total_cost)
        VALUES (v_in_id, v_item.product_id, v_qty, v_unit_cost, v_total_cost);
    END LOOP;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, new_values)
    VALUES (
        v_user_id,
        'TRANSFER_INVENTORY',
        'inventory_movements',
        v_out_id::TEXT,
        jsonb_build_object(
            'from_warehouse_id', p_from_warehouse_id,
            'from_warehouse_name', v_from_name,
            'to_warehouse_id', p_to_warehouse_id,
            'to_warehouse_name', v_to_name,
            'out_movement_id', v_out_id,
            'out_movement_number', v_out_number,
            'in_movement_id', v_in_id,
            'in_movement_number', v_in_number,
            'items', p_items
        )
    );

    RETURN jsonb_build_object(
        'out_movement_id', v_out_id,
        'out_movement_number', v_out_number,
        'in_movement_id', v_in_id,
        'in_movement_number', v_in_number,
        'is_duplicate', false
    );
END;
$$;

-- 8. create_warehouse: admin, supervisor, warehouse
CREATE OR REPLACE FUNCTION public.create_warehouse(
    p_name TEXT,
    p_description TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_clean_name TEXT;
    v_wh public.warehouses%ROWTYPE;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role IS NULL OR v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para crear bodegas';
    END IF;

    v_clean_name := NULLIF(TRIM(COALESCE(p_name, '')), '');
    IF v_clean_name IS NULL THEN
        RAISE EXCEPTION 'El nombre de la bodega es obligatorio';
    END IF;

    IF EXISTS (SELECT 1 FROM public.warehouses WHERE LOWER(TRIM(name)) = LOWER(v_clean_name) AND is_active = true) THEN
        RAISE EXCEPTION 'Ya existe una bodega activa con el nombre "%"', v_clean_name;
    END IF;

    INSERT INTO public.warehouses (name, description, is_active)
    VALUES (v_clean_name, NULLIF(TRIM(COALESCE(p_description, '')), ''), true)
    RETURNING * INTO v_wh;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, new_values)
    VALUES (
        v_user_id,
        'CREATE_WAREHOUSE',
        'warehouses',
        v_wh.id::TEXT,
        to_jsonb(v_wh)
    );

    RETURN to_jsonb(v_wh);
END;
$$;

-- 9. create_return y update_return_status: admin, supervisor, warehouse
CREATE OR REPLACE FUNCTION public.create_return(
    p_owner public.return_owner,
    p_platform public.return_platform,
    p_warehouse_id UUID,
    p_condition public.return_condition DEFAULT 'good',
    p_restock BOOLEAN DEFAULT false,
    p_reason TEXT DEFAULT NULL,
    p_notes TEXT DEFAULT NULL,
    p_items JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_return_id UUID;
    v_return_number INTEGER;
    v_status public.return_status;
    v_movement_id UUID := NULL;
    v_item RECORD;
    v_prod_exists BOOLEAN;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role IS NULL OR v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para registrar devoluciones';
    END IF;

    IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'Debe incluir al menos un producto devuelto';
    END IF;

    IF p_restock AND p_owner <> 'MotoSteel' THEN
        RAISE EXCEPTION 'Regla de negocio: solo las devoluciones de MotoSteel pueden reingresar al inventario';
    END IF;

    IF p_restock AND p_condition <> 'good' THEN
        RAISE EXCEPTION 'Solo los productos en buen estado pueden reingresar al inventario vendible';
    END IF;

    IF p_restock THEN
        v_status := 'restocked';
    ELSIF p_condition = 'damaged' THEN
        v_status := 'damaged';
    ELSE
        v_status := 'pending';
    END IF;

    INSERT INTO public.returns (
        owner,
        platform,
        status,
        condition,
        restocked,
        warehouse_id,
        user_id,
        reason,
        notes,
        created_at,
        updated_at
    )
    VALUES (
        p_owner,
        p_platform,
        v_status,
        p_condition,
        p_restock,
        p_warehouse_id,
        v_user_id,
        NULLIF(TRIM(COALESCE(p_reason, '')), ''),
        NULLIF(TRIM(COALESCE(p_notes, '')), ''),
        now(),
        now()
    )
    RETURNING id, return_number INTO v_return_id, v_return_number;

    FOR v_item IN
        SELECT
            (it->>'product_id')::UUID AS product_id,
            (it->>'quantity')::NUMERIC(12,4) AS quantity
        FROM jsonb_array_elements(p_items) AS it
    LOOP
        IF v_item.quantity IS NULL OR v_item.quantity <= 0 THEN
            RAISE EXCEPTION 'La cantidad devuelta debe ser mayor a cero';
        END IF;

        SELECT EXISTS (
            SELECT 1 FROM public.products WHERE id = v_item.product_id
        ) INTO v_prod_exists;

        IF NOT v_prod_exists THEN
            RAISE EXCEPTION 'Producto % no encontrado', v_item.product_id;
        END IF;

        INSERT INTO public.return_items (return_id, product_id, quantity)
        VALUES (v_return_id, v_item.product_id, v_item.quantity);
    END LOOP;

    IF p_restock THEN
        v_movement_id := public._restock_return_items(
            v_return_id,
            v_return_number,
            p_warehouse_id,
            v_user_id
        );

        UPDATE public.returns
        SET movement_id = v_movement_id
        WHERE id = v_return_id;
    END IF;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, new_values)
    VALUES (
        v_user_id,
        'CREATE_RETURN',
        'returns',
        v_return_id::TEXT,
        jsonb_build_object(
            'return_number', v_return_number,
            'owner', p_owner,
            'platform', p_platform,
            'status', v_status,
            'condition', p_condition,
            'restocked', p_restock
        )
    );

    RETURN jsonb_build_object(
        'return_id', v_return_id,
        'return_number', v_return_number,
        'status', v_status,
        'movement_id', v_movement_id
    );
END;
$$;

CREATE OR REPLACE FUNCTION public.update_return_status(
    p_return_id UUID,
    p_new_status public.return_status,
    p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role public.user_role;
    v_ret public.returns%ROWTYPE;
    v_movement_id UUID := NULL;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role IS NULL OR v_user_role NOT IN ('admin', 'supervisor', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para actualizar devoluciones';
    END IF;

    SELECT * INTO v_ret
    FROM public.returns
    WHERE id = p_return_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Devolución no encontrada';
    END IF;

    IF v_ret.restocked AND p_new_status <> 'restocked' THEN
        RAISE EXCEPTION 'Esta devolución ya fue reingresada al inventario y no puede revertirse su estado';
    END IF;

    IF p_new_status = 'restocked' THEN
        IF v_ret.owner <> 'MotoSteel' THEN
            RAISE EXCEPTION 'Regla de negocio: solo las devoluciones de MotoSteel pueden reingresar al inventario';
        END IF;

        IF NOT v_ret.restocked THEN
            v_movement_id := public._restock_return_items(
                v_ret.id,
                v_ret.return_number,
                v_ret.warehouse_id,
                v_user_id
            );
        END IF;
    END IF;

    UPDATE public.returns
    SET status = p_new_status,
        restocked = CASE WHEN p_new_status = 'restocked' THEN true ELSE v_ret.restocked END,
        movement_id = COALESCE(v_movement_id, v_ret.movement_id),
        notes = COALESCE(NULLIF(TRIM(COALESCE(p_notes, '')), ''), v_ret.notes),
        updated_at = now()
    WHERE id = p_return_id;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (
        v_user_id,
        'UPDATE_RETURN_STATUS',
        'returns',
        p_return_id::TEXT,
        jsonb_build_object('status', v_ret.status, 'restocked', v_ret.restocked),
        jsonb_build_object('status', p_new_status, 'restocked', (p_new_status = 'restocked' OR v_ret.restocked))
    );

    RETURN true;
END;
$$;

-- 10. update_user_role: EXCLUSIVO para admin (supervisor ya NO edita usuarios)
CREATE OR REPLACE FUNCTION public.update_user_role(
    p_user_id UUID,
    p_new_role public.user_role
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
        RAISE EXCEPTION 'Regla de seguridad violada: no puedes modificar tu propio rol';
    END IF;

    SELECT role INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor_id AND is_active = true;

    IF v_actor_role IS NULL OR v_actor_role != 'admin' THEN
        RAISE EXCEPTION 'Permiso denegado: solo el Administrador puede modificar roles de usuarios';
    END IF;

    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Usuario no encontrado';
    END IF;

    IF v_target_profile.role = 'admin' AND p_new_role != 'admin' THEN
        IF (SELECT COUNT(*) FROM public.profiles WHERE role = 'admin' AND is_active = true) <= 1 THEN
            RAISE EXCEPTION 'Operación rechazada: no se puede remover el rol al único Administrador activo del sistema';
        END IF;
    END IF;

    UPDATE public.profiles
    SET role = p_new_role,
        updated_at = now()
    WHERE id = p_user_id;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (
        v_actor_id,
        'UPDATE_USER_ROLE',
        'profiles',
        p_user_id::TEXT,
        jsonb_build_object('role', v_target_profile.role),
        jsonb_build_object('role', p_new_role)
    );

    RETURN true;
END;
$$;

-- 11. deactivate_user: EXCLUSIVO para admin (supervisor NO puede desactivar/eliminar usuarios)
CREATE OR REPLACE FUNCTION public.deactivate_user(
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
        RAISE EXCEPTION 'Regla de seguridad violada: no puedes desactivar tu propia cuenta';
    END IF;

    SELECT role INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor_id AND is_active = true;

    IF v_actor_role IS NULL OR v_actor_role != 'admin' THEN
        RAISE EXCEPTION 'Permiso denegado: solo el Administrador puede desactivar usuarios';
    END IF;

    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Usuario no encontrado';
    END IF;

    IF NOT v_target_profile.is_active THEN
        RETURN true;
    END IF;

    IF v_target_profile.role = 'admin' THEN
        IF (SELECT COUNT(*) FROM public.profiles WHERE role = 'admin' AND is_active = true) <= 1 THEN
            RAISE EXCEPTION 'Operación rechazada: no se puede desactivar al último Administrador activo del sistema';
        END IF;
    END IF;

    UPDATE public.profiles
    SET is_active = false,
        updated_at = now()
    WHERE id = p_user_id;

    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, old_values, new_values)
    VALUES (
        v_actor_id,
        'DEACTIVATE_USER',
        'profiles',
        p_user_id::TEXT,
        jsonb_build_object('is_active', true),
        jsonb_build_object('is_active', false)
    );

    RETURN true;
END;
$$;

-- 12. Corregir trigger handle_new_user() y políticas RLS de profiles
-- Evita que usuarios nuevos sin rol explícito reciban 'admin' por defecto,
-- y elimina políticas de auto-inserción/auto-edición inseguras sobre profiles.
DROP POLICY IF EXISTS "profiles_self_insert_policy" ON public.profiles;
DROP POLICY IF EXISTS "profiles_self_update_policy" ON public.profiles;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_meta_role TEXT;
    v_role public.user_role;
    v_user_count INT;
BEGIN
    v_meta_role := NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'role', '')), '');

    SELECT COUNT(*) INTO v_user_count FROM public.profiles;

    IF v_user_count = 0 THEN
        v_role := 'admin';
    ELSIF v_meta_role IN ('admin', 'supervisor', 'warehouse') THEN
        v_role := v_meta_role::public.user_role;
    ELSE
        v_role := 'warehouse';
    END IF;

    INSERT INTO public.profiles (id, email, full_name, role, is_active, created_at, updated_at)
    VALUES (
        new.id,
        new.email,
        COALESCE(NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'full_name', '')), ''), split_part(new.email, '@', 1)),
        v_role,
        true,
        now(),
        now()
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        role = CASE
            WHEN v_meta_role IN ('admin', 'supervisor', 'warehouse') THEN EXCLUDED.role
            ELSE public.profiles.role
        END,
        updated_at = now();

    RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
