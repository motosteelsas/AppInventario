-- ==============================================================================
-- MOTO STEEL INVENTORY - RESET COMPLETO, ESQUEMAS, FUNCIONES Y SEED
-- ==============================================================================
-- ⚠️  ADVERTENCIA CRÍTICA — EXCLUSIVO PARA ENTORNO LOCAL / DESARROLLO
-- Este script DESTRUYE todas las tablas, funciones, tipos y datos existentes
-- mediante DROP TABLE ... CASCADE. NO lo ejecutes en producción ni staging.
-- Para entornos productivos aplica únicamente las migraciones incrementales
-- ubicadas en supabase/migrations/.
--
-- Bloqueo de seguridad: si la base ya contiene public.profiles, debes
-- habilitar explícitamente el reset antes de correr este archivo:
--   SET app.allow_full_reset = 'YES_LOCAL_ONLY';
-- ==============================================================================

DO $$
BEGIN
    IF to_regclass('public.profiles') IS NOT NULL
       AND current_setting('app.allow_full_reset', true) IS DISTINCT FROM 'YES_LOCAL_ONLY' THEN
        RAISE EXCEPTION 'BLOQUEO DE SEGURIDAD: full_setup_and_reset.sql solo debe ejecutarse en entorno local. Para autorizar el borrado total ejecuta primero: SET app.allow_full_reset = ''YES_LOCAL_ONLY'';';
    END IF;
END $$;

-- ------------------------------------------------------------------------------
-- PASO 1: LIMPIEZA TOTAL (DROP TABLES, TRIGGERS, FUNCTIONS Y ENUMS)
-- ------------------------------------------------------------------------------
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;

DROP FUNCTION IF EXISTS public.create_product(TEXT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.update_product(UUID, TEXT, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.delete_product(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.create_inventory_movement(movement_type, UUID, TEXT, TEXT, TEXT, JSONB) CASCADE;
DROP FUNCTION IF EXISTS public.get_inventory(UUID, TEXT) CASCADE;
DROP FUNCTION IF EXISTS public.get_inventory_summary(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_product_movements(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.update_user_role(UUID, user_role) CASCADE;
DROP FUNCTION IF EXISTS public.deactivate_user(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.current_user_role() CASCADE;

DROP TABLE IF EXISTS public.audit_logs CASCADE;
DROP TABLE IF EXISTS public.inventory_movement_items CASCADE;
DROP TABLE IF EXISTS public.inventory_movements CASCADE;
DROP TABLE IF EXISTS public.inventory CASCADE;
DROP TABLE IF EXISTS public.products CASCADE;
DROP TABLE IF EXISTS public.warehouses CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

DROP TYPE IF EXISTS public.movement_status CASCADE;
DROP TYPE IF EXISTS public.movement_type CASCADE;
DROP TYPE IF EXISTS public.user_role CASCADE;

-- ------------------------------------------------------------------------------
-- PASO 2: EXTENSIONES Y ENUMS
-- ------------------------------------------------------------------------------
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE public.user_role AS ENUM ('admin', 'supervisor', 'warehouse');
CREATE TYPE public.movement_type AS ENUM ('receipt', 'issue', 'adjustment_in', 'adjustment_out');
CREATE TYPE public.movement_status AS ENUM ('completed', 'cancelled');

-- ------------------------------------------------------------------------------
-- PASO 3: TABLAS NORMALIZADAS
-- ------------------------------------------------------------------------------

-- PROFILES (Asociado a auth.users de Supabase)
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE RESTRICT,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    role public.user_role NOT NULL DEFAULT 'warehouse',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- WAREHOUSES (Bodegas físicas)
CREATE TABLE public.warehouses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- PRODUCTS (Catálogo técnico sin SKU, códigos de barras ni categorías)
CREATE TABLE public.products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    variant TEXT DEFAULT NULL,
    brand TEXT DEFAULT NULL,
    motorcycle_reference TEXT DEFAULT NULL,
    description TEXT,
    sale_price NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (sale_price >= 0),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- INVENTORY (Existencias por bodega con no-negatividad estricta)
CREATE TABLE public.inventory (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
    quantity NUMERIC(14, 4) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    average_cost NUMERIC(16, 4) NOT NULL DEFAULT 0 CHECK (average_cost >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT unique_product_warehouse UNIQUE (product_id, warehouse_id)
);

-- INVENTORY MOVEMENTS (Encabezado)
CREATE TABLE public.inventory_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_number BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
    movement_type public.movement_type NOT NULL,
    warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    reference TEXT,
    notes TEXT,
    idempotency_key TEXT UNIQUE,
    status public.movement_status NOT NULL DEFAULT 'completed',
    cancelled_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    cancelled_at TIMESTAMPTZ,
    cancellation_reason TEXT,
    related_movement_id UUID REFERENCES public.inventory_movements(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- INVENTORY MOVEMENT ITEMS (Detalle de productos)
CREATE TABLE public.inventory_movement_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movement_id UUID NOT NULL REFERENCES public.inventory_movements(id) ON DELETE RESTRICT,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    quantity NUMERIC(14, 4) NOT NULL CHECK (quantity > 0),
    unit_cost NUMERIC(16, 4) NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
    total_cost NUMERIC(16, 4) NOT NULL DEFAULT 0 CHECK (total_cost >= 0)
);

-- AUDIT LOGS (Trazabilidad inmutable)
CREATE TABLE public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ------------------------------------------------------------------------------
-- PASO 4: ÍNDICES DE ALTO RENDIMIENTO
-- ------------------------------------------------------------------------------
CREATE INDEX idx_profiles_role ON public.profiles(role);
CREATE INDEX idx_products_name ON public.products(name);
CREATE INDEX idx_products_variant ON public.products(variant);
CREATE INDEX idx_products_brand ON public.products(brand);
CREATE INDEX idx_products_motorcycle_ref ON public.products(motorcycle_reference);
CREATE INDEX idx_products_is_active ON public.products(is_active);
CREATE INDEX idx_inventory_product ON public.inventory(product_id);
CREATE INDEX idx_inventory_warehouse ON public.inventory(warehouse_id);
CREATE INDEX idx_movements_warehouse ON public.inventory_movements(warehouse_id);
CREATE INDEX idx_movements_user ON public.inventory_movements(user_id);
CREATE INDEX idx_movements_created_at ON public.inventory_movements(created_at);
CREATE INDEX idx_movements_type ON public.inventory_movements(movement_type);
CREATE INDEX idx_movement_items_movement ON public.inventory_movement_items(movement_id);
CREATE INDEX idx_movement_items_product ON public.inventory_movement_items(product_id);
CREATE INDEX idx_audit_logs_created_at ON public.audit_logs(created_at);
CREATE INDEX idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX idx_audit_logs_entity ON public.audit_logs(entity_type, entity_id);

-- ------------------------------------------------------------------------------
-- PASO 5: ROW LEVEL SECURITY (RLS)
-- ------------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.warehouses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movement_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

-- RLS: profiles
CREATE POLICY "profiles_select_policy" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "profiles_admin_all_policy" ON public.profiles FOR ALL TO authenticated USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

-- RLS: warehouses
CREATE POLICY "warehouses_select_policy" ON public.warehouses FOR SELECT TO authenticated USING (is_active = true OR public.current_user_role() = 'admin');
CREATE POLICY "warehouses_admin_mutation_policy" ON public.warehouses FOR ALL TO authenticated USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

-- RLS: products
CREATE POLICY "products_select_policy" ON public.products FOR SELECT TO authenticated USING (is_active = true OR public.current_user_role() = 'admin');
CREATE POLICY "products_admin_full_access" ON public.products FOR ALL TO authenticated USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');

-- RLS: inventory, movements y items (solo lectura para clientes; mutación exclusivamente vía RPC)
CREATE POLICY "inventory_select_policy" ON public.inventory FOR SELECT TO authenticated USING (true);
CREATE POLICY "movements_select_policy" ON public.inventory_movements FOR SELECT TO authenticated USING (true);
CREATE POLICY "movement_items_select_policy" ON public.inventory_movement_items FOR SELECT TO authenticated USING (true);

-- RLS: audit_logs (solo Admin y Supervisor)
CREATE POLICY "audit_logs_select_policy" ON public.audit_logs FOR SELECT TO authenticated USING (public.current_user_role() IN ('admin', 'supervisor'));

-- ------------------------------------------------------------------------------
-- PASO 6: FUNCIONES RPC TRANSACCIONALES
-- ------------------------------------------------------------------------------

-- 1. create_product (Admin y Bodega)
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
    v_user_role public.user_role;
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

-- 2. update_product (Solo Admin)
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

    SELECT * INTO v_old_product
    FROM public.products
    WHERE id = p_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto no encontrado';
    END IF;

    UPDATE public.products
    SET name = TRIM(p_name),
        description = TRIM(p_description),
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

-- 3. delete_product (Eliminación lógica: Admin y Bodega)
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

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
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

-- 4. create_inventory_movement (Atómica transaccional con FOR UPDATE y Costo Promedio Móvil)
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

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: el rol % no tiene autorización para registrar movimientos', v_user_role;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.warehouses WHERE id = p_warehouse_id AND is_active = true) THEN
        RAISE EXCEPTION 'Bodega no encontrada o inactiva';
    END IF;

    -- Idempotencia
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

    -- Bloqueo ordenado FOR UPDATE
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

-- 5. get_inventory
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

-- 6. get_inventory_summary (Dashboard KPI)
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
    SELECT COUNT(DISTINCT p.id) INTO v_total_products
    FROM public.products p
    WHERE p.is_active = true;

    SELECT
        COALESCE(SUM(i.quantity), 0),
        ROUND(COALESCE(SUM(i.quantity * i.average_cost), 0), 2)
    INTO v_total_units, v_total_value
    FROM public.inventory i
    JOIN public.products p ON p.id = i.product_id
    WHERE p.is_active = true
      AND (p_warehouse_id IS NULL OR i.warehouse_id = p_warehouse_id);

    SELECT COUNT(*) INTO v_recent_receipts
    FROM public.inventory_movements m
    WHERE m.movement_type = 'receipt'
      AND (p_warehouse_id IS NULL OR m.warehouse_id = p_warehouse_id)
      AND m.created_at >= (now() - INTERVAL '30 days');

    SELECT COUNT(*) INTO v_recent_issues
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

-- 7. get_product_movements (Kardex por producto)
CREATE OR REPLACE FUNCTION public.get_product_movements(
    p_product_id UUID
)
RETURNS TABLE (
    movement_id UUID,
    movement_number BIGINT,
    movement_type public.movement_type,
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

-- 8. update_user_role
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

    IF v_actor_role NOT IN ('admin', 'supervisor') THEN
        RAISE EXCEPTION 'Permiso denegado: rol no autorizado para cambiar roles';
    END IF;

    SELECT * INTO v_target_profile
    FROM public.profiles
    WHERE id = p_user_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Usuario no encontrado';
    END IF;

    IF v_actor_role = 'supervisor' THEN
        IF p_new_role = 'admin' THEN
            RAISE EXCEPTION 'Permiso denegado: un supervisor no puede asignar el rol Administrador';
        END IF;
        IF v_target_profile.role = 'admin' THEN
            RAISE EXCEPTION 'Permiso denegado: un supervisor no puede modificar el rol de un Administrador';
        END IF;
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

-- 9. deactivate_user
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
        RETURN true;
    END IF;

    IF v_actor_role = 'supervisor' AND v_target_profile.role = 'admin' THEN
        RAISE EXCEPTION 'Permiso denegado: un supervisor no puede desactivar a un Administrador';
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

-- ------------------------------------------------------------------------------
-- PASO 7: SEED Y DISPARADOR DE SINCRONIZACIÓN AUTOMÁTICA
-- ------------------------------------------------------------------------------

-- Bodega Principal Moto Steel
INSERT INTO public.warehouses (id, name, description, is_active)
VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'Bodega Principal Moto Steel',
    'Bodega central de almacenamiento y distribución',
    true
)
ON CONFLICT (name) DO NOTHING;

-- Trigger para sincronizar automáticamente usuarios creados en Supabase Auth con profiles
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role public.user_role;
    v_user_count INT;
BEGIN
    SELECT COUNT(*) INTO v_user_count FROM public.profiles;
    IF v_user_count = 0 THEN
        v_role := 'admin';
    ELSE
        v_role := 'warehouse';
    END IF;

    INSERT INTO public.profiles (id, full_name, email, role, is_active)
    VALUES (
        new.id,
        COALESCE(NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'full_name', '')), ''), split_part(new.email, '@', 1)),
        new.email,
        v_role,
        true
    )
    ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        role = public.profiles.role;

    RETURN new;
END;
$$;

CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- Sincronizar usuarios existentes en auth.users si ya hubiera alguno
INSERT INTO public.profiles (id, full_name, email, role, is_active)
SELECT
    id,
    COALESCE(NULLIF(TRIM(COALESCE(raw_user_meta_data->>'full_name', '')), ''), split_part(email, '@', 1)),
    email,
    'warehouse'::public.user_role,
    true
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- Conceder permisos mínimos de acceso a las tablas públicas para roles de Supabase
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.warehouses TO authenticated;
GRANT SELECT ON public.products TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.inventory TO authenticated;
GRANT SELECT ON public.inventory_movements TO authenticated;
GRANT SELECT ON public.inventory_movement_items TO authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;
