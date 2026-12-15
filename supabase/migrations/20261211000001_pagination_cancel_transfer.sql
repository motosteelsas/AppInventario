-- ============================================================================
-- Moto Steel Inventory - Paginación, Anulación de Movimientos y Traslados
-- 1. Índices trigram y B-Tree para búsquedas y paginación real
-- 2. get_inventory paginado con p_limit y p_offset opcionales
-- 3. Columnas de anulación y relación en inventory_movements
-- 4. RPC cancel_inventory_movement (Admin, transaccional, contramovimiento)
-- 5. RPC transfer_inventory (Admin/Bodega, atómica entre bodegas, sin deadlocks)
-- 6. RPC create_warehouse (Admin, para habilitar sedes/bodegas adicionales)
-- ============================================================================

-- 1. Extensión e Índices de búsqueda y paginación
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_products_name_trgm
    ON public.products USING gin (name gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_products_variant_trgm
    ON public.products USING gin (COALESCE(variant, '') gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_created_at_desc
    ON public.inventory_movements (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at_desc
    ON public.audit_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_returns_created_at_desc
    ON public.returns (created_at DESC);

-- 2. Columnas aditivas para trazabilidad de anulaciones y traslados
ALTER TABLE public.inventory_movements
    ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
    ADD COLUMN IF NOT EXISTS related_movement_id UUID REFERENCES public.inventory_movements(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_inventory_movements_related
    ON public.inventory_movements (related_movement_id)
    WHERE related_movement_id IS NOT NULL;

-- 3. Actualizar get_inventory con soporte opcional de paginación real (LIMIT / OFFSET)
-- Mantiene retrocompatibilidad: p_limit = NULL retorna todos los registros.
DROP FUNCTION IF EXISTS public.get_inventory(UUID, TEXT);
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
        OR TRIM(p_search) = ''
        OR p.name ILIKE '%' || TRIM(p_search) || '%'
        OR COALESCE(p.variant, '') ILIKE '%' || TRIM(p_search) || '%'
      )
    ORDER BY p.name ASC, p.variant ASC NULLS FIRST, w.created_at ASC
    LIMIT CASE WHEN p_limit IS NULL THEN NULL ELSE GREATEST(p_limit, 1) END
    OFFSET GREATEST(COALESCE(p_offset, 0), 0);
$$;

-- 4. FUNCTION: cancel_inventory_movement
-- Roles permitidos: únicamente admin.
-- Crea un contramovimiento auditable y marca el original como 'cancelled'.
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
    -- Validar autenticación y rol administrador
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

    IF v_user_role != 'admin' THEN
        RAISE EXCEPTION 'Permiso denegado: solo el Administrador puede anular movimientos de inventario';
    END IF;

    v_clean_reason := NULLIF(TRIM(COALESCE(p_reason, '')), '');
    IF v_clean_reason IS NULL OR LENGTH(v_clean_reason) < 3 THEN
        RAISE EXCEPTION 'Debe indicar un motivo obligatorio (mínimo 3 caracteres) para anular el movimiento';
    END IF;

    -- Bloquear el movimiento original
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

    -- Determinar tipo del contramovimiento
    IF v_mov.movement_type IN ('receipt', 'adjustment_in') THEN
        v_reversal_type := 'adjustment_out';
    ELSE
        v_reversal_type := 'adjustment_in';
    END IF;

    -- Bloquear productos implicados en orden ascendente para evitar deadlocks
    PERFORM 1
    FROM public.products
    WHERE id IN (
        SELECT DISTINCT product_id
        FROM public.inventory_movement_items
        WHERE movement_id = p_movement_id
    )
    ORDER BY id
    FOR UPDATE;

    -- Crear encabezado del contramovimiento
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

    -- Revertir existencias y costos producto por producto en orden determinístico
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
            -- Revertir una entrada implica descontar del stock actual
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
            -- Revertir una salida o ajuste negativo implica reintegrar el stock al costo de salida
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

    -- Marcar el movimiento original como anulado conservando su registro histórico
    UPDATE public.inventory_movements
    SET status = 'cancelled',
        cancelled_by = v_user_id,
        cancelled_at = now(),
        cancellation_reason = v_clean_reason,
        related_movement_id = COALESCE(related_movement_id, v_reversal_id)
    WHERE id = p_movement_id;

    -- Auditoría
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

-- 5. FUNCTION: transfer_inventory
-- Roles permitidos: admin, warehouse.
-- Traslado atómico entre dos bodegas activas: registra salida en origen y entrada en destino
-- conservando el costo promedio de origen y recalculando el costo promedio ponderado en destino.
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

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no tiene autorización para trasladar inventario', v_user_role;
    END IF;

    IF p_from_warehouse_id IS NULL OR p_to_warehouse_id IS NULL THEN
        RAISE EXCEPTION 'Debe seleccionar bodega origen y bodega destino';
    END IF;

    IF p_from_warehouse_id = p_to_warehouse_id THEN
        RAISE EXCEPTION 'La bodega origen y la bodega destino deben ser diferentes';
    END IF;

    -- Idempotencia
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

    -- Bloquear ambas bodegas en orden determinístico (evita deadlocks)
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

    -- Validar items y evitar duplicados dentro del mismo traslado
    SELECT array_agg(DISTINCT (item->>'product_id')::UUID ORDER BY (item->>'product_id')::UUID)
    INTO v_product_ids
    FROM jsonb_array_elements(p_items) AS item;

    IF array_length(v_product_ids, 1) != jsonb_array_length(p_items) THEN
        RAISE EXCEPTION 'No incluya el mismo producto duplicado en un mismo traslado';
    END IF;

    -- Bloquear productos en orden ascendente
    PERFORM 1
    FROM public.products
    WHERE id = ANY(v_product_ids) AND is_active = true
    ORDER BY id
    FOR UPDATE;

    IF (SELECT count(*) FROM public.products WHERE id = ANY(v_product_ids) AND is_active = true) != array_length(v_product_ids, 1) THEN
        RAISE EXCEPTION 'Uno o más productos no existen o están inactivos/eliminados';
    END IF;

    -- Crear encabezados de salida (origen) y entrada (destino)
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

    -- Procesar productos ordenados por product_id y bloquear origen/destino en orden de warehouse_id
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

        -- Garantizar filas en ambos inventarios y bloquear en orden determinístico de warehouse_id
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

        -- Descontar en origen (mantiene average_cost en origen)
        UPDATE public.inventory
        SET quantity = v_from_inv.quantity - v_qty,
            updated_at = now()
        WHERE id = v_from_inv.id;

        -- Recalcular costo promedio ponderado en destino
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

        -- Items en movimiento de salida y entrada
        INSERT INTO public.inventory_movement_items (movement_id, product_id, quantity, unit_cost, total_cost)
        VALUES (v_out_id, v_item.product_id, v_qty, v_unit_cost, v_total_cost);

        INSERT INTO public.inventory_movement_items (movement_id, product_id, quantity, unit_cost, total_cost)
        VALUES (v_in_id, v_item.product_id, v_qty, v_unit_cost, v_total_cost);
    END LOOP;

    -- Auditoría consolidada del traslado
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

-- 6. FUNCTION: create_warehouse (Admin) para habilitar bodegas adicionales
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

    IF v_user_role IS NULL OR v_user_role != 'admin' THEN
        RAISE EXCEPTION 'Permiso denegado: solo el Administrador puede crear bodegas';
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

-- 7. Permisos explícitos para Supabase Auth
GRANT SELECT ON public.warehouses TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.get_inventory(UUID, TEXT, INTEGER, INTEGER) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_inventory_movement(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.transfer_inventory(UUID, UUID, TEXT, TEXT, TEXT, JSONB) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_warehouse(TEXT, TEXT) TO authenticated, service_role;
