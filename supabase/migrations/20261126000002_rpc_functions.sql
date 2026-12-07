-- ==============================================================================
-- MOTO STEEL INVENTORY - RPC STORED FUNCTIONS
-- Transactional Business Logic & Security Definer Procedures
-- ==============================================================================

-- 1. FUNCTION: create_product
-- Allowed Roles: admin, warehouse
CREATE OR REPLACE FUNCTION public.create_product(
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
    v_user_role user_role;
    v_new_product public.products%ROWTYPE;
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

    INSERT INTO public.products (name, description, is_active)
    VALUES (TRIM(p_name), TRIM(p_description), true)
    RETURNING * INTO v_new_product;

    -- Registrar auditoría
    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, new_values)
    VALUES (
        v_user_id,
        'CREATE_PRODUCT',
        'products',
        v_new_product.id::TEXT,
        to_jsonb(v_new_product)
    );

    RETURN to_jsonb(v_new_product);
END;
$$;

-- 2. FUNCTION: update_product
-- Allowed Roles: admin ONLY (warehouse and supervisor CANNOT update general product data)
CREATE OR REPLACE FUNCTION public.update_product(
    p_id UUID,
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
    v_user_role user_role;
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

    SELECT * INTO v_old_product
    FROM public.products
    WHERE id = p_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto no encontrado';
    END IF;

    UPDATE public.products
    SET name = TRIM(p_name),
        description = TRIM(p_description),
        updated_at = timezone('America/Bogota', now())
    WHERE id = p_id
    RETURNING * INTO v_new_product;

    -- Registrar auditoría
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

-- 3. FUNCTION: delete_product (Logical deletion)
-- Allowed Roles: admin, warehouse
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
    v_user_role user_role;
    v_product public.products%ROWTYPE;
BEGIN
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no puede eliminar productos', v_user_role;
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = p_id AND is_active = true;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto no encontrado o ya inactivo';
    END IF;

    -- Eliminación lógica obligatoria
    UPDATE public.products
    SET is_active = false,
        updated_at = timezone('America/Bogota', now())
    WHERE id = p_id;

    -- Registrar auditoría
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

-- 4. FUNCTION: create_inventory_movement
-- Allowed Roles: admin, warehouse (Supervisor CANNOT execute movements)
-- Applies FOR UPDATE locks in sorted product order to prevent deadlocks and race conditions.
-- Enforces moving weighted average cost and non-negative stock constraint.
CREATE OR REPLACE FUNCTION public.create_inventory_movement(
    p_movement_type movement_type,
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
    v_user_role user_role;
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
    -- Validar autenticación
    v_user_id := auth.uid();
    IF v_user_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    -- Validar rol del actor
    SELECT role INTO v_user_role
    FROM public.profiles
    WHERE id = v_user_id AND is_active = true;

    IF v_user_role IS NULL THEN
        RAISE EXCEPTION 'Usuario inactivo o no autorizado';
    END IF;

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no tiene autorización para registrar movimientos de inventario', v_user_role;
    END IF;

    -- Validar bodega
    IF NOT EXISTS (SELECT 1 FROM public.warehouses WHERE id = p_warehouse_id AND is_active = true) THEN
        RAISE EXCEPTION 'Bodega no encontrada o inactiva';
    END IF;

    -- Manejo de Idempotencia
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

    -- Validar que vengan items
    IF jsonb_array_length(p_items) = 0 THEN
        RAISE EXCEPTION 'El movimiento debe incluir al menos un producto';
    END IF;

    -- Validaciones de justificación para ajustes
    IF p_movement_type IN ('adjustment_in', 'adjustment_out') THEN
        IF p_notes IS NULL OR TRIM(p_notes) = '' THEN
            RAISE EXCEPTION 'Los ajustes de inventario requieren una justificación obligatoria en las notas';
        END IF;
    END IF;

    -- Obtener lista ordenada de product_ids para adquirir bloqueos FOR UPDATE sin deadlocks
    SELECT array_agg(DISTINCT (item->>'product_id')::UUID ORDER BY (item->>'product_id')::UUID)
    INTO v_product_ids
    FROM jsonb_array_elements(p_items) AS item;

    -- Bloquear productos en orden ascendente y validar que estén activos
    PERFORM 1
    FROM public.products
    WHERE id = ANY(v_product_ids) AND is_active = true
    ORDER BY id
    FOR UPDATE;

    IF (SELECT count(*) FROM public.products WHERE id = ANY(v_product_ids) AND is_active = true) != array_length(v_product_ids, 1) THEN
        RAISE EXCEPTION 'Uno o más productos no existen o están inactivos/eliminados';
    END IF;

    -- Insertar encabezado de movimiento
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

    -- Procesar cada producto en el movimiento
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

        -- Bloquear o crear registro de existencias en la bodega
        SELECT * INTO v_inv
        FROM public.inventory
        WHERE product_id = v_item.product_id AND warehouse_id = p_warehouse_id
        FOR UPDATE;

        IF NOT FOUND THEN
            INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
            VALUES (v_item.product_id, p_warehouse_id, 0, 0)
            RETURNING * INTO v_inv;
        END IF;

        -- LÓGICA POR TIPO DE MOVIMIENTO
        CASE p_movement_type
            WHEN 'receipt' THEN
                -- Entrada: Requiere costo unitario de entrada >= 0
                v_unit_cost := COALESCE(v_item.unit_cost, 0);
                IF v_unit_cost < 0 THEN
                    RAISE EXCEPTION 'El costo unitario de entrada no puede ser negativo';
                END IF;

                v_new_qty := v_inv.quantity + v_qty;
                IF v_new_qty > 0 THEN
                    -- Fórmula Costo Promedio Ponderado Móvil:
                    -- ((Existencias anteriores * Costo anterior) + (Cantidad recibida * Costo de entrada)) / Nueva cantidad
                    v_new_avg_cost := ROUND(
                        (((v_inv.quantity * v_inv.average_cost) + (v_qty * v_unit_cost)) / v_new_qty),
                        4
                    );
                ELSE
                    v_new_avg_cost := 0;
                END IF;
                v_total_cost := ROUND(v_qty * v_unit_cost, 4);

            WHEN 'adjustment_in' THEN
                -- Ajuste positivo: Se valora al costo justificado indicado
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
                -- Salida: Descuenta existencias, NO permite existencias negativas
                IF v_inv.quantity < v_qty THEN
                    RAISE EXCEPTION 'Existencias insuficientes para el producto %. Disponibles: %, Solicitadas: %',
                        v_item.product_id, v_inv.quantity, v_qty;
                END IF;

                v_new_qty := v_inv.quantity - v_qty;
                -- Las salidas utilizan el costo promedio vigente
                v_unit_cost := v_inv.average_cost;
                v_new_avg_cost := v_inv.average_cost;
                v_total_cost := ROUND(v_qty * v_unit_cost, 4);

            WHEN 'adjustment_out' THEN
                -- Ajuste negativo: Disminuye existencias, NO permite existencias negativas
                IF v_inv.quantity < v_qty THEN
                    RAISE EXCEPTION 'Existencias insuficientes para ajuste negativo en producto %. Disponibles: %, Solicitadas: %',
                        v_item.product_id, v_inv.quantity, v_qty;
                END IF;

                v_new_qty := v_inv.quantity - v_qty;
                -- Los ajustes negativos valoran al costo promedio vigente
                v_unit_cost := v_inv.average_cost;
                v_new_avg_cost := v_inv.average_cost;
                v_total_cost := ROUND(v_qty * v_unit_cost, 4);
        END CASE;

        -- Actualizar existencias e inventario
        UPDATE public.inventory
        SET quantity = v_new_qty,
            average_cost = v_new_avg_cost,
            updated_at = timezone('America/Bogota', now())
        WHERE id = v_inv.id;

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
            v_item.product_id,
            v_qty,
            v_unit_cost,
            v_total_cost
        );
    END LOOP;

    -- Registrar auditoría del movimiento completo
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

-- 5. FUNCTION: get_inventory
CREATE OR REPLACE FUNCTION public.get_inventory(
    p_warehouse_id UUID DEFAULT NULL,
    p_search TEXT DEFAULT NULL
)
RETURNS TABLE (
    product_id UUID,
    product_name TEXT,
    product_description TEXT,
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

-- 6. FUNCTION: get_inventory_summary (Dashboard KPI)
CREATE OR REPLACE FUNCTION public.get_inventory_summary(
    p_warehouse_id UUID DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_total_products BIGINT;
    v_total_units NUMERIC;
    v_total_value NUMERIC;
    v_recent_receipts BIGINT;
    v_recent_issues BIGINT;
BEGIN
    -- Total de productos activos
    SELECT COUNT(DISTINCT p.id)
    INTO v_total_products
    FROM public.products p
    WHERE p.is_active = true;

    -- Unidades y valorización total en inventario
    SELECT
        COALESCE(SUM(i.quantity), 0),
        ROUND(COALESCE(SUM(i.quantity * i.average_cost), 0), 2)
    INTO v_total_units, v_total_value
    FROM public.inventory i
    JOIN public.products p ON p.id = i.product_id
    WHERE p.is_active = true
      AND (p_warehouse_id IS NULL OR i.warehouse_id = p_warehouse_id);

    -- Conteo de movimientos recientes (últimos 30 días)
    SELECT COUNT(*)
    INTO v_recent_receipts
    FROM public.inventory_movements m
    WHERE m.movement_type = 'receipt'
      AND (p_warehouse_id IS NULL OR m.warehouse_id = p_warehouse_id)
      AND m.created_at >= (now() - INTERVAL '30 days');

    SELECT COUNT(*)
    INTO v_recent_issues
    FROM public.inventory_movements m
    WHERE m.movement_type = 'issue'
      AND (p_warehouse_id IS NULL OR m.warehouse_id = p_warehouse_id)
      AND m.created_at >= (now() - INTERVAL '30 days');

    RETURN jsonb_build_object(
        'total_products', v_total_products,
        'total_units', v_total_units,
        'total_value', v_total_value,
        'recent_receipts_count', v_recent_receipts,
        'recent_issues_count', v_recent_issues
    );
END;
$$;

-- 7. FUNCTION: get_product_movements (Kardex histórico de un producto)
CREATE OR REPLACE FUNCTION public.get_product_movements(
    p_product_id UUID
)
RETURNS TABLE (
    movement_id UUID,
    movement_number BIGINT,
    movement_type movement_type,
    created_at TIMESTAMPTZ,
    user_name TEXT,
    reference TEXT,
    notes TEXT,
    quantity NUMERIC,
    unit_cost NUMERIC,
    total_cost NUMERIC
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT
        m.id AS movement_id,
        m.movement_number,
        m.movement_type,
        m.created_at,
        u.full_name AS user_name,
        m.reference,
        m.notes,
        mi.quantity,
        mi.unit_cost,
        mi.total_cost
    FROM public.inventory_movement_items mi
    JOIN public.inventory_movements m ON m.id = mi.movement_id
    JOIN public.profiles u ON u.id = m.user_id
    WHERE mi.product_id = p_product_id
    ORDER BY m.created_at DESC;
$$;

-- 8. FUNCTION: update_user_role
-- Admin can assign any role. Supervisor can ONLY assign 'supervisor' or 'warehouse' (never 'admin').
-- No one can modify their own role.
CREATE OR REPLACE FUNCTION public.update_user_role(
    p_user_id UUID,
    p_new_role user_role
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_actor_id UUID;
    v_actor_role user_role;
    v_target_profile public.profiles%ROWTYPE;
BEGIN
    v_actor_id := auth.uid();
    IF v_actor_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    -- Regla: Ningún usuario puede modificarse el rol a sí mismo
    IF v_actor_id = p_user_id THEN
        RAISE EXCEPTION 'Regla de seguridad violada: no puedes modificar tu propio rol';
    END IF;

    SELECT role INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor_id AND is_active = true;

    IF v_actor_role NOT IN ('admin', 'supervisor') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para cambiar roles';
    END IF;

    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Usuario no encontrado';
    END IF;

    -- Reglas específicas para Supervisor:
    -- 1. Supervisor no puede asignar el rol admin
    -- 2. Supervisor no puede modificar a un usuario que ya sea admin
    IF v_actor_role = 'supervisor' THEN
        IF p_new_role = 'admin' THEN
            RAISE EXCEPTION 'Permiso denegado: un supervisor no puede asignar el rol Administrador';
        END IF;
        IF v_target_profile.role = 'admin' THEN
            RAISE EXCEPTION 'Permiso denegado: un supervisor no puede modificar el rol de un Administrador';
        END IF;
    END IF;

    -- Regla: No permitir despojar del rol admin al último administrador activo
    IF v_target_profile.role = 'admin' AND p_new_role != 'admin' THEN
        IF (SELECT COUNT(*) FROM public.profiles WHERE role = 'admin' AND is_active = true) <= 1 THEN
            RAISE EXCEPTION 'Operación rechazada: no se puede remover el rol al único Administrador activo del sistema';
        END IF;
    END IF;

    UPDATE public.profiles
    SET role = p_new_role,
        updated_at = timezone('America/Bogota', now())
    WHERE id = p_user_id;

    -- Registrar auditoría obligatoria de cambio de rol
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

-- 9. FUNCTION: deactivate_user
-- Admin can deactivate supervisor and warehouse (and other admins if not the last one).
-- Supervisor can ONLY deactivate supervisor and warehouse.
-- No one can deactivate themselves. Last active admin cannot be deactivated.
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
    v_actor_role user_role;
    v_target_profile public.profiles%ROWTYPE;
BEGIN
    v_actor_id := auth.uid();
    IF v_actor_id IS NULL THEN
        RAISE EXCEPTION 'No autenticado';
    END IF;

    -- Regla: Nadie puede desactivar su propia cuenta
    IF v_actor_id = p_user_id THEN
        RAISE EXCEPTION 'Regla de seguridad violada: no puedes desactivar tu propia cuenta';
    END IF;

    SELECT role INTO v_actor_role
    FROM public.profiles
    WHERE id = v_actor_id AND is_active = true;

    IF v_actor_role NOT IN ('admin', 'supervisor') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para desactivar usuarios';
    END IF;

    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Usuario no encontrado';
    END IF;

    IF NOT v_target_profile.is_active THEN
        RETURN true; -- Ya está inactivo
    END IF;

    -- Regla Supervisor: no puede desactivar administradores
    IF v_actor_role = 'supervisor' AND v_target_profile.role = 'admin' THEN
        RAISE EXCEPTION 'Permiso denegado: un supervisor no puede desactivar a un Administrador';
    END IF;

    -- Regla: No desactivar al último administrador activo
    IF v_target_profile.role = 'admin' THEN
        IF (SELECT COUNT(*) FROM public.profiles WHERE role = 'admin' AND is_active = true) <= 1 THEN
            RAISE EXCEPTION 'Operación rechazada: no se puede desactivar al último Administrador activo del sistema';
        END IF;
    END IF;

    UPDATE public.profiles
    SET is_active = false,
        updated_at = timezone('America/Bogota', now())
    WHERE id = p_user_id;

    -- Registrar auditoría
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
