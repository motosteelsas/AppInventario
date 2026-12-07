-- ==============================================================================
-- pgTAP Suite 02: Entradas, Salidas, Ajustes, Costo Promedio Ponderado Móvil,
-- Idempotencia, Multi-bodega, Rollback Transaccional y Auditoría
-- ==============================================================================
BEGIN;
SELECT plan(14);

-- Preparar usuario de prueba autenticado (Admin) dentro de la transacción de test
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
VALUES (
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'admin-pgtap@motosteel.test',
  crypt('TestPass123!', gen_salt('bf')),
  now(),
  '{"full_name":"Admin pgTAP","role":"admin"}'::jsonb,
  'authenticated',
  'authenticated'
);

INSERT INTO public.profiles (id, full_name, email, role, is_active)
VALUES ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Admin pgTAP', 'admin-pgtap@motosteel.test', 'admin', true)
ON CONFLICT (id) DO UPDATE SET role = 'admin', is_active = true;

-- Simular sesión autenticada como Admin
SELECT set_config('request.jwt.claims', '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

-- 1. Crear producto con costo inicial $20.000 y stock inicial 10 unidades
SELECT lives_ok(
  $$
    SELECT public.create_product(
      'Bomba delantera Test',
      NULL,
      35000,
      20000,
      10,
      'Cromada'
    )
  $$,
  'create_product crea producto con variante, stock inicial y movimiento receipt'
);

-- 2. Verificar que quedó registrado el movimiento inicial y auditoría
SELECT is(
  (SELECT quantity FROM public.inventory i JOIN public.products p ON p.id = i.product_id WHERE p.name = 'Bomba delantera Test'),
  10.0000::NUMERIC,
  'Stock inicial en bodega principal es exactamente 10'
);

SELECT is(
  (SELECT COUNT(*)::INT FROM public.audit_logs WHERE action = 'CREATE_PRODUCT' AND user_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  1,
  'Se registra evento CREATE_PRODUCT en audit_logs'
);

-- 3. Entrada adicional: 5 unidades a $25.000 -> Costo Promedio Ponderado Móvil = (10*20000 + 5*25000)/15 = 21666.6667
SELECT lives_ok(
  $$
    SELECT public.create_inventory_movement(
      'receipt',
      'a0000000-0000-0000-0000-000000000001',
      'FAC-TEST-001',
      'Reposición de prueba',
      'idem-receipt-001',
      jsonb_build_array(
        jsonb_build_object(
          'product_id', (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1),
          'quantity', 5,
          'unit_cost', 25000
        )
      )
    )
  $$,
  'Entrada de 5 unidades a $25.000 se ejecuta correctamente'
);

SELECT is(
  (SELECT quantity FROM public.inventory i JOIN public.products p ON p.id = i.product_id WHERE p.name = 'Bomba delantera Test'),
  15.0000::NUMERIC,
  'Stock tras entrada acumula 15 unidades'
);

SELECT is(
  (SELECT average_cost FROM public.inventory i JOIN public.products p ON p.id = i.product_id WHERE p.name = 'Bomba delantera Test'),
  21666.6667::NUMERIC,
  'Costo promedio ponderado móvil es exactamente 21666.6667'
);

-- 4. Idempotencia: repetir la misma clave NO debe volver a sumar stock
SELECT lives_ok(
  $$
    SELECT public.create_inventory_movement(
      'receipt',
      'a0000000-0000-0000-0000-000000000001',
      'FAC-TEST-001',
      'Reintento duplicado',
      'idem-receipt-001',
      jsonb_build_array(
        jsonb_build_object(
          'product_id', (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1),
          'quantity', 5,
          'unit_cost', 25000
        )
      )
    )
  $$,
  'Reintento con misma idempotency_key retorna sin error'
);

SELECT is(
  (SELECT quantity FROM public.inventory i JOIN public.products p ON p.id = i.product_id WHERE p.name = 'Bomba delantera Test'),
  15.0000::NUMERIC,
  'Idempotencia mantiene stock en 15 unidades sin duplicar movimiento'
);

-- 5. Salida válida: retirar 4 unidades -> stock queda en 11 y costo promedio permanece intacto
SELECT lives_ok(
  $$
    SELECT public.create_inventory_movement(
      'issue',
      'a0000000-0000-0000-0000-000000000001',
      'DESP-001',
      'Venta de prueba',
      'idem-issue-001',
      jsonb_build_array(
        jsonb_build_object(
          'product_id', (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1),
          'quantity', 4
        )
      )
    )
  $$,
  'Salida de 4 unidades se registra correctamente'
);

SELECT is(
  (SELECT average_cost FROM public.inventory i JOIN public.products p ON p.id = i.product_id WHERE p.name = 'Bomba delantera Test'),
  21666.6667::NUMERIC,
  'Salida mantiene intacto el costo promedio ponderado'
);

-- 6. Bloqueo de stock negativo + reversión atómica (rollback de subtransacción)
SELECT throws_ok(
  $$
    SELECT public.create_inventory_movement(
      'issue',
      'a0000000-0000-0000-0000-000000000001',
      'DESP-FAIL',
      'Intento sobregiro',
      'idem-issue-fail',
      jsonb_build_array(
        jsonb_build_object(
          'product_id', (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1),
          'quantity', 50
        )
      )
    )
  $$,
  'P0001',
  NULL,
  'Salida mayor al stock disponible es rechazada'
);

SELECT is(
  (SELECT quantity FROM public.inventory i JOIN public.products p ON p.id = i.product_id WHERE p.name = 'Bomba delantera Test'),
  11.0000::NUMERIC,
  'Rollback transaccional preserva stock intacto en 11 unidades tras error'
);

-- 7. Ajuste sin justificación es rechazado
SELECT throws_ok(
  $$
    SELECT public.create_inventory_movement(
      'adjustment_out',
      'a0000000-0000-0000-0000-000000000001',
      NULL,
      '',
      'idem-adj-fail',
      jsonb_build_array(
        jsonb_build_object(
          'product_id', (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1),
          'quantity', 1
        )
      )
    )
  $$,
  'P0001',
  NULL,
  'Ajuste sin justificación obligatoria lanza excepción'
);

-- 8. Aislamiento multi-bodega y traslado compuesto (issue bodega 1 + receipt bodega 2)
RESET ROLE;
INSERT INTO public.warehouses (id, name, description, is_active)
VALUES ('b0000000-0000-0000-0000-000000000002', 'Bodega Norte Test', 'Bodega secundaria de prueba', true);

SET LOCAL ROLE authenticated;
SELECT public.create_inventory_movement(
  'issue',
  'a0000000-0000-0000-0000-000000000001',
  'TRASLADO-01',
  'Salida hacia Bodega Norte',
  'idem-transfer-out-1',
  jsonb_build_array(
    jsonb_build_object(
      'product_id', (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1),
      'quantity', 3
    )
  )
);
SELECT public.create_inventory_movement(
  'receipt',
  'b0000000-0000-0000-0000-000000000002',
  'TRASLADO-01',
  'Ingreso desde Bodega Principal',
  'idem-transfer-in-1',
  jsonb_build_array(
    jsonb_build_object(
      'product_id', (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1),
      'quantity', 3,
      'unit_cost', 21666.6667
    )
  )
);

SELECT is(
  (
    SELECT ARRAY[
      (SELECT quantity FROM public.inventory WHERE warehouse_id = 'a0000000-0000-0000-0000-000000000001' AND product_id = (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1)),
      (SELECT quantity FROM public.inventory WHERE warehouse_id = 'b0000000-0000-0000-0000-000000000002' AND product_id = (SELECT id FROM public.products WHERE name = 'Bomba delantera Test' LIMIT 1))
    ]
  ),
  ARRAY[8.0000::NUMERIC, 3.0000::NUMERIC],
  'Traslado entre bodegas mantiene existencias consistentes (8 origen, 3 destino)'
);

SELECT * FROM finish();
ROLLBACK;
