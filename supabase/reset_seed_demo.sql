-- ============================================================================
-- MOTO STEEL INVENTORY - LIMPIEZA SELECTIVA DEL SEED DEMO
-- Elimina EXCLUSIVAMENTE los datos creados por supabase/seed_demo.sql
-- (prefijo UUID 'd3000000-') y cualquier movimiento, traslado, anulación o
-- devolución de prueba asociada a esos productos o a la Bodega Norte Demo.
-- NO elimina usuarios, Bodega Principal ni registros reales de producción.
-- ============================================================================

BEGIN;

DO $$
DECLARE
    v_demo_wh_id UUID := 'd3000000-0000-4000-8000-000000000102';
    v_demo_return_ids UUID[] := ARRAY[]::UUID[];
    v_demo_movement_ids UUID[] := ARRAY[]::UUID[];
    v_extra_movement_ids UUID[] := ARRAY[]::UUID[];
BEGIN
    -- 1. Identificar devoluciones demo o que referencien productos/bodega demo
    IF to_regclass('public.returns') IS NOT NULL THEN
        SELECT COALESCE(array_agg(DISTINCT r.id), ARRAY[]::UUID[])
        INTO v_demo_return_ids
        FROM public.returns r
        LEFT JOIN public.return_items ri ON ri.return_id = r.id
        WHERE r.id::TEXT LIKE 'd3000000-%'
           OR r.warehouse_id = v_demo_wh_id
           OR ri.product_id::TEXT LIKE 'd3000000-%';

        IF array_length(v_demo_return_ids, 1) > 0 THEN
            DELETE FROM public.return_items
            WHERE return_id = ANY(v_demo_return_ids);

            DELETE FROM public.returns
            WHERE id = ANY(v_demo_return_ids);
        END IF;
    END IF;

    -- 2. Identificar movimientos demo o que involucren productos/bodega demo
    SELECT COALESCE(array_agg(DISTINCT m.id), ARRAY[]::UUID[])
    INTO v_demo_movement_ids
    FROM public.inventory_movements m
    LEFT JOIN public.inventory_movement_items mi ON mi.movement_id = m.id
    WHERE m.id::TEXT LIKE 'd3000000-%'
       OR m.warehouse_id = v_demo_wh_id
       OR mi.product_id::TEXT LIKE 'd3000000-%';

    -- Incluir también movimientos enlazados en ambas direcciones (traslados / anulaciones)
    IF array_length(v_demo_movement_ids, 1) > 0 THEN
        SELECT COALESCE(array_agg(DISTINCT id), ARRAY[]::UUID[])
        INTO v_extra_movement_ids
        FROM public.inventory_movements
        WHERE id IN (
            SELECT related_movement_id
            FROM public.inventory_movements
            WHERE id = ANY(v_demo_movement_ids)
              AND related_movement_id IS NOT NULL
        )
           OR related_movement_id = ANY(v_demo_movement_ids);

        IF array_length(v_extra_movement_ids, 1) > 0 THEN
            v_demo_movement_ids := (
                SELECT array_agg(DISTINCT x)
                FROM unnest(v_demo_movement_ids || v_extra_movement_ids) AS x
            );
        END IF;

        -- Romper autoreferencias related_movement_id antes de borrar
        UPDATE public.inventory_movements
        SET related_movement_id = NULL
        WHERE id = ANY(v_demo_movement_ids)
           OR related_movement_id = ANY(v_demo_movement_ids);

        DELETE FROM public.inventory_movement_items
        WHERE movement_id = ANY(v_demo_movement_ids);

        DELETE FROM public.inventory_movements
        WHERE id = ANY(v_demo_movement_ids);
    END IF;

    -- 3. Eliminar inventarios de productos demo o de la bodega demo
    DELETE FROM public.inventory
    WHERE product_id::TEXT LIKE 'd3000000-%'
       OR warehouse_id = v_demo_wh_id;

    -- 4. Limpiar logs de auditoría asociados exclusivamente a los registros demo
    DELETE FROM public.audit_logs
    WHERE entity_id LIKE 'd3000000-%'
       OR (array_length(v_demo_movement_ids, 1) > 0 AND entity_id = ANY(v_demo_movement_ids::TEXT[]))
       OR (array_length(v_demo_return_ids, 1) > 0 AND entity_id = ANY(v_demo_return_ids::TEXT[]));

    -- 5. Eliminar productos demo y la bodega demo
    DELETE FROM public.products
    WHERE id::TEXT LIKE 'd3000000-%';

    DELETE FROM public.warehouses
    WHERE id = v_demo_wh_id;
END $$;

COMMIT;
