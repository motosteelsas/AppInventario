-- ============================================================================
-- MOTO STEEL INVENTORY - SEED DEMO (DATOS DE PRUEBA AISLADOS)
-- Ejecutar únicamente en ambientes de pruebas/desarrollo desde el SQL Editor.
-- Todos los registros usan UUIDs prefijados con 'd3000000-' para permitir
-- su limpieza exacta con supabase/reset_seed_demo.sql sin afectar datos reales.
-- ============================================================================

BEGIN;

DO $$
DECLARE
    v_main_wh_id UUID;
    v_demo_wh_id UUID := 'd3000000-0000-4000-8000-000000000102';
    v_actor_id UUID;
    v_rec_mov_id UUID := 'd3000000-0000-4000-8000-000000000201';
    v_iss_mov_id UUID := 'd3000000-0000-4000-8000-000000000202';
    v_ret_1_id UUID := 'd3000000-0000-4000-8000-000000000301';
    v_ret_2_id UUID := 'd3000000-0000-4000-8000-000000000302';
BEGIN
    -- 1. Ubicar bodega principal existente (o crearla si el entorno está vacío)
    SELECT id INTO v_main_wh_id
    FROM public.warehouses
    WHERE is_active = true
    ORDER BY created_at ASC
    LIMIT 1;

    IF v_main_wh_id IS NULL THEN
        v_main_wh_id := 'a0000000-0000-0000-0000-000000000001';
        INSERT INTO public.warehouses (id, name, description, is_active)
        VALUES (
            v_main_wh_id,
            'Bodega Principal Moto Steel',
            'Bodega central de almacenamiento y distribución',
            true
        )
        ON CONFLICT (id) DO NOTHING;
    END IF;

    -- 2. Crear segunda bodega demo para probar traslados multi-bodega
    INSERT INTO public.warehouses (id, name, description, is_active)
    VALUES (
        v_demo_wh_id,
        'Bodega Norte Demo',
        'Sede demo para pruebas de traslados multi-bodega',
        true
    )
    ON CONFLICT (id) DO NOTHING;

    -- 3. Insertar catálogo demo: productos únicos y con variaciones, marcas, referencias y precios variados
    INSERT INTO public.products (id, name, variant, brand, motorcycle_reference, description, sale_price, is_active)
    VALUES
        -- Productos únicos (variant = NULL)
        ('d3000000-0000-4000-8000-000000000001', 'Kit Arrastre Reforzado', NULL, 'Bajaj', 'Pulsar NS 200', 'Cadena paso 520 con piñón y corona', 165000, true),
        ('d3000000-0000-4000-8000-000000000002', 'Kit Arrastre Reforzado', NULL, 'Yamaha', 'FZ 2.0', 'Kit completo acero templado', 148000, true),
        ('d3000000-0000-4000-8000-000000000003', 'Guaya Clutch Original', NULL, 'Honda', 'CB 190R', 'Cable de embrague alta resistencia', 42000, true),
        ('d3000000-0000-4000-8000-000000000004', 'Filtro Aire Alto Flujo', NULL, 'Suzuki', 'Gixxer 150', 'Filtro lavable deportivo', 78000, true),
        ('d3000000-0000-4000-8000-000000000005', 'Bujía Iridium Laser', NULL, 'Universal', 'Todas', 'Bujía alto rendimiento multiuso', 55000, true),
        ('d3000000-0000-4000-8000-000000000006', 'Sliders Protección Motor', NULL, 'KTM', 'Duke 200', 'Protector chasis CNC anticaída', 240000, true),

        -- Productos con variaciones (variant IS NOT NULL)
        ('d3000000-0000-4000-8000-000000000007', 'Bomba Delantera 3D', 'Negro-Cromado', 'Universal', 'Todas', 'Bomba radial 3D freno delantero', 135000, true),
        ('d3000000-0000-4000-8000-000000000008', 'Bomba Delantera 3D', 'Negro-Azul', 'Universal', 'Todas', 'Bomba radial 3D freno delantero', 135000, true),
        ('d3000000-0000-4000-8000-000000000009', 'Bomba Delantera 3D', 'Dorada', 'Universal', 'Todas', 'Bomba radial 3D freno delantero', 142000, true),
        ('d3000000-0000-4000-8000-000000000010', 'Espejos Rizoma Tomok', 'Negra', 'Yamaha', 'MT-03', 'Par de espejos aluminio CNC', 110000, true),
        ('d3000000-0000-4000-8000-000000000011', 'Espejos Rizoma Tomok', 'Rojo-Negro', 'Yamaha', 'MT-03', 'Par de espejos aluminio CNC', 115000, true),
        ('d3000000-0000-4000-8000-000000000012', 'Maniguetas Abatibles CNC', 'Negra', 'Bajaj', 'Dominar 400', 'Juego de maniguetas regulables', 185000, true),
        ('d3000000-0000-4000-8000-000000000013', 'Maniguetas Abatibles CNC', 'Negro-Dorado', 'Bajaj', 'Dominar 400', 'Juego de maniguetas regulables', 195000, true),
        ('d3000000-0000-4000-8000-000000000014', 'Pastillas Freno Cerámica', 'Delantera', 'AKT', 'NKD 125', 'Juego pastillas cerámicas', 35000, true)
    ON CONFLICT (id) DO NOTHING;

    -- 4. Inicializar existencias y costos promedio ponderados variados en Bodega Principal
    INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost, updated_at)
    VALUES
        ('d3000000-0000-4000-8000-000000000001', v_main_wh_id, 14, 98000, now()),
        ('d3000000-0000-4000-8000-000000000002', v_main_wh_id, 6, 89000, now()),
        ('d3000000-0000-4000-8000-000000000003', v_main_wh_id, 30, 21000, now()),
        ('d3000000-0000-4000-8000-000000000004', v_main_wh_id, 2, 46000, now()),
        ('d3000000-0000-4000-8000-000000000005', v_main_wh_id, 45, 28000, now()),
        ('d3000000-0000-4000-8000-000000000006', v_main_wh_id, 4, 155000, now()),
        ('d3000000-0000-4000-8000-000000000007', v_main_wh_id, 11, 76000, now()),
        ('d3000000-0000-4000-8000-000000000008', v_main_wh_id, 0, 76000, now()),
        ('d3000000-0000-4000-8000-000000000009', v_main_wh_id, 7, 81000, now()),
        ('d3000000-0000-4000-8000-000000000010', v_main_wh_id, 9, 64000, now()),
        ('d3000000-0000-4000-8000-000000000011', v_main_wh_id, 3, 67000, now()),
        ('d3000000-0000-4000-8000-000000000012', v_main_wh_id, 8, 112000, now()),
        ('d3000000-0000-4000-8000-000000000013', v_main_wh_id, 5, 118000, now()),
        ('d3000000-0000-4000-8000-000000000014', v_main_wh_id, 22, 18000, now()),
        -- Stock inicial en Bodega Norte Demo para algunos artículos
        ('d3000000-0000-4000-8000-000000000005', v_demo_wh_id, 10, 28000, now()),
        ('d3000000-0000-4000-8000-000000000007', v_demo_wh_id, 3, 76000, now()),
        ('d3000000-0000-4000-8000-000000000014', v_demo_wh_id, 8, 18000, now())
    ON CONFLICT (product_id, warehouse_id) DO NOTHING;

    -- 5. Si existe al menos un perfil activo, registrar movimientos y devoluciones demo
    SELECT id INTO v_actor_id
    FROM public.profiles
    WHERE is_active = true
    ORDER BY (role = 'admin') DESC, created_at ASC
    LIMIT 1;

    IF v_actor_id IS NOT NULL THEN
        -- Movimiento de entrada demo
        INSERT INTO public.inventory_movements (
            id, movement_type, warehouse_id, user_id, reference, notes, idempotency_key, status, created_at
        )
        VALUES (
            v_rec_mov_id,
            'receipt',
            v_main_wh_id,
            v_actor_id,
            'DEMO-FAC-001',
            'Ingreso demo de mercancía inicial para pruebas',
            'DEMO_SEED_RECEIPT_01',
            'completed',
            now() - INTERVAL '2 days'
        )
        ON CONFLICT (id) DO NOTHING;

        IF NOT EXISTS (SELECT 1 FROM public.inventory_movement_items WHERE movement_id = v_rec_mov_id) THEN
            INSERT INTO public.inventory_movement_items (movement_id, product_id, quantity, unit_cost, total_cost)
            VALUES
                (v_rec_mov_id, 'd3000000-0000-4000-8000-000000000001', 14, 98000, 1372000),
                (v_rec_mov_id, 'd3000000-0000-4000-8000-000000000007', 11, 76000, 836000);
        END IF;

        -- Movimiento de salida demo
        INSERT INTO public.inventory_movements (
            id, movement_type, warehouse_id, user_id, reference, notes, idempotency_key, status, created_at
        )
        VALUES (
            v_iss_mov_id,
            'issue',
            v_main_wh_id,
            v_actor_id,
            'DEMO-DESP-001',
            'Despacho demo de mostrador para pruebas',
            'DEMO_SEED_ISSUE_01',
            'completed',
            now() - INTERVAL '1 day'
        )
        ON CONFLICT (id) DO NOTHING;

        IF NOT EXISTS (SELECT 1 FROM public.inventory_movement_items WHERE movement_id = v_iss_mov_id) THEN
            INSERT INTO public.inventory_movement_items (movement_id, product_id, quantity, unit_cost, total_cost)
            VALUES
                (v_iss_mov_id, 'd3000000-0000-4000-8000-000000000005', 5, 28000, 140000);
        END IF;

        -- Devoluciones demo (si la tabla public.returns existe)
        IF to_regclass('public.returns') IS NOT NULL THEN
            INSERT INTO public.returns (
                id, owner, platform, status, condition, restocked, warehouse_id, user_id, reason, notes, created_at
            )
            VALUES
                (
                    v_ret_1_id,
                    'MotoSteel',
                    'Mercado Libre',
                    'pending',
                    'good',
                    false,
                    v_main_wh_id,
                    v_actor_id,
                    'Cliente solicitó cambio de referencia (DEMO)',
                    'Registro de prueba DEMO_SEED',
                    now() - INTERVAL '12 hours'
                ),
                (
                    v_ret_2_id,
                    'Jhon',
                    'Dropi / Contraentrega',
                    'delivered_to_owner',
                    'damaged',
                    false,
                    v_main_wh_id,
                    v_actor_id,
                    'Empaque averiado en transporte (DEMO)',
                    'Registro de prueba DEMO_SEED',
                    now() - INTERVAL '6 hours'
                )
            ON CONFLICT (id) DO NOTHING;

            IF NOT EXISTS (SELECT 1 FROM public.return_items WHERE return_id = v_ret_1_id) THEN
                INSERT INTO public.return_items (return_id, product_id, quantity)
                VALUES (v_ret_1_id, 'd3000000-0000-4000-8000-000000000001', 1);
            END IF;

            IF NOT EXISTS (SELECT 1 FROM public.return_items WHERE return_id = v_ret_2_id) THEN
                INSERT INTO public.return_items (return_id, product_id, quantity)
                VALUES (v_ret_2_id, 'd3000000-0000-4000-8000-000000000010', 1);
            END IF;
        END IF;
    END IF;
END $$;

COMMIT;
