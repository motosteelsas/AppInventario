-- ==============================================================================
-- MOTO STEEL INVENTORY - RETURNS MODULE MIGRATION
-- Gestión de devoluciones por plataforma y propietario (MotoSteel | Jhon)
-- ==============================================================================

-- 1. ENUMS
DO $$ BEGIN
    CREATE TYPE return_owner AS ENUM ('MotoSteel', 'Jhon');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE return_platform AS ENUM (
        'Mercado Libre',
        'Dropi / Contraentrega',
        'Tienda Web / Shopify',
        'WhatsApp / Venta Directa'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE return_status AS ENUM (
        'pending',
        'restocked',
        'delivered_to_owner',
        'damaged'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE return_condition AS ENUM ('good', 'damaged', 'incomplete');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. TABLES
CREATE TABLE IF NOT EXISTS public.returns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_number SERIAL UNIQUE,
    owner return_owner NOT NULL,
    platform return_platform NOT NULL,
    status return_status NOT NULL DEFAULT 'pending',
    condition return_condition NOT NULL DEFAULT 'good',
    restocked BOOLEAN NOT NULL DEFAULT false,
    movement_id UUID REFERENCES public.inventory_movements(id) ON DELETE SET NULL,
    warehouse_id UUID NOT NULL REFERENCES public.warehouses(id) ON DELETE RESTRICT,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    reason TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT chk_returns_owner_restock CHECK (
        owner = 'MotoSteel' OR (restocked = false AND status <> 'restocked')
    )
);

CREATE TABLE IF NOT EXISTS public.return_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    return_id UUID NOT NULL REFERENCES public.returns(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    quantity NUMERIC(12,4) NOT NULL CHECK (quantity > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. INDEXES
CREATE INDEX IF NOT EXISTS idx_returns_owner ON public.returns(owner);
CREATE INDEX IF NOT EXISTS idx_returns_platform ON public.returns(platform);
CREATE INDEX IF NOT EXISTS idx_returns_status ON public.returns(status);
CREATE INDEX IF NOT EXISTS idx_returns_created_at ON public.returns(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_return_items_return_id ON public.return_items(return_id);

-- 4. RLS
ALTER TABLE public.returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.return_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "returns_select_policy" ON public.returns;
CREATE POLICY "returns_select_policy"
ON public.returns FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "return_items_select_policy" ON public.return_items;
CREATE POLICY "return_items_select_policy"
ON public.return_items FOR SELECT
TO authenticated
USING (true);

-- Direct client inserts/updates/deletes are strictly forbidden; use RPCs.

-- 5. INTERNAL HELPER: Apply restock movement to inventory safely
CREATE OR REPLACE FUNCTION public._restock_return_items(
    p_return_id UUID,
    p_return_number INTEGER,
    p_warehouse_id UUID,
    p_user_id UUID
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_movement_id UUID;
    v_item RECORD;
    v_inv RECORD;
    v_qty NUMERIC(12,4);
    v_unit_cost NUMERIC(12,4);
    v_total_cost NUMERIC(12,4);
BEGIN
    INSERT INTO public.inventory_movements (
        movement_type,
        warehouse_id,
        user_id,
        reference,
        notes,
        status,
        created_at
    )
    VALUES (
        'adjustment_in',
        p_warehouse_id,
        p_user_id,
        'DEV-' || p_return_number,
        'Reingreso automático al inventario desde devolución #DEV-' || p_return_number,
        'completed',
        now()
    )
    RETURNING id INTO v_movement_id;

    -- Lock inventory rows in deterministic order to avoid deadlocks
    FOR v_item IN
        SELECT ri.product_id, ri.quantity
        FROM public.return_items ri
        WHERE ri.return_id = p_return_id
        ORDER BY ri.product_id
    LOOP
        v_qty := v_item.quantity;

        SELECT id, quantity, average_cost
        INTO v_inv
        FROM public.inventory
        WHERE product_id = v_item.product_id
          AND warehouse_id = p_warehouse_id
        ORDER BY id
        FOR UPDATE;

        IF NOT FOUND THEN
            INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
            VALUES (v_item.product_id, p_warehouse_id, v_qty, 0, now());
            v_unit_cost := 0;
        ELSE
            UPDATE public.inventory
            SET quantity = v_inv.quantity + v_qty,
                updated_at = now()
            WHERE id = v_inv.id;
            v_unit_cost := v_inv.average_cost;
        END IF;

        v_total_cost := ROUND(v_qty * v_unit_cost, 4);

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

    RETURN v_movement_id;
END;
$$;

-- 6. RPC: create_return
CREATE OR REPLACE FUNCTION public.create_return(
    p_owner return_owner,
    p_platform return_platform,
    p_warehouse_id UUID,
    p_condition return_condition DEFAULT 'good',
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
    v_user_role user_role;
    v_return_id UUID;
    v_return_number INTEGER;
    v_status return_status;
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

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
        RAISE EXCEPTION 'Permiso denegado: solo Administrador o Bodega pueden registrar devoluciones';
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

-- 7. RPC: update_return_status
CREATE OR REPLACE FUNCTION public.update_return_status(
    p_return_id UUID,
    p_new_status return_status,
    p_notes TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_id UUID;
    v_user_role user_role;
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

    IF v_user_role NOT IN ('admin', 'warehouse') THEN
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

-- 8. TABLE & RPC GRANTS PARA ROLES DE SUPABASE
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
REVOKE ALL ON public.returns FROM anon;
REVOKE ALL ON public.return_items FROM anon;
GRANT SELECT ON public.returns TO authenticated;
GRANT SELECT ON public.return_items TO authenticated;
GRANT ALL ON public.returns TO service_role;
GRANT ALL ON public.return_items TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.returns_return_number_seq TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_return(
    return_owner,
    return_platform,
    UUID,
    return_condition,
    BOOLEAN,
    TEXT,
    TEXT,
    JSONB
) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_return_status(
    UUID,
    return_status,
    TEXT
) TO authenticated, service_role;
