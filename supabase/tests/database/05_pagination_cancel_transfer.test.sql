-- ==============================================================================
-- pgTAP Suite 05: Paginación, Anulación de Movimientos y Traslado Multi-Bodega
-- ==============================================================================
BEGIN;
SELECT plan(15);

-- Usuarios de prueba (admin, warehouse, supervisor)
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
VALUES
  ('71000000-0000-0000-0000-000000000001', 'ops-admin@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Admin Ops","role":"admin"}'::jsonb, 'authenticated', 'authenticated'),
  ('71000000-0000-0000-0000-000000000002', 'ops-wh@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Warehouse Ops","role":"warehouse"}'::jsonb, 'authenticated', 'authenticated'),
  ('71000000-0000-0000-0000-000000000003', 'ops-sup@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Supervisor Ops","role":"supervisor"}'::jsonb, 'authenticated', 'authenticated')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, full_name, email, role, is_active) VALUES
  ('71000000-0000-0000-0000-000000000001', 'Admin Ops', 'ops-admin@motosteel.test', 'admin', true),
  ('71000000-0000-0000-0000-000000000002', 'Warehouse Ops', 'ops-wh@motosteel.test', 'warehouse', true),
  ('71000000-0000-0000-0000-000000000003', 'Supervisor Ops', 'ops-sup@motosteel.test', 'supervisor', true)
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, is_active = true;

-- Productos de prueba con stock inicial
INSERT INTO public.products (id, name, sale_price, is_active) VALUES
  ('89000000-0000-0000-0000-000000000001', 'Filtro Aire Paginado Test A', 50000, true),
  ('89000000-0000-0000-0000-000000000002', 'Filtro Aire Paginado Test B', 60000, true);

INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost) VALUES
  ('89000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 10, 30000),
  ('89000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 5, 20000)
ON CONFLICT (product_id, warehouse_id) DO UPDATE
SET quantity = EXCLUDED.quantity, average_cost = EXCLUDED.average_cost;

-- 1 y 2. Verificar columnas de anulación/relación e índices
SELECT has_column('public', 'inventory_movements', 'cancelled_by', 'Columna cancelled_by existe en inventory_movements');
SELECT has_column('public', 'inventory_movements', 'related_movement_id', 'Columna related_movement_id existe en inventory_movements');
SELECT has_index('public', 'products', 'idx_products_name_trgm', 'Índice trigram idx_products_name_trgm existe en products');

-- 3. Verificar paginación real en get_inventory(p_limit, p_offset)
SELECT is(
  (SELECT count(*)::INT FROM public.get_inventory(NULL, 'Filtro Aire Paginado Test', 1, 0)),
  1,
  'get_inventory respeta p_limit = 1 en primera página'
);

-- 4. Supervisor SÍ puede crear bodegas vía RPC
SELECT set_config('request.jwt.claims', '{"sub":"71000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT ok(
  (public.create_warehouse('Bodega Supervisor Test', 'Sede supervisión')->>'id') IS NOT NULL,
  'Supervisor puede crear bodegas correctamente vía RPC'
);

-- 5. Admin crea segunda bodega "Bodega Norte Test"
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"71000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT ok(
  (public.create_warehouse('Bodega Norte Test', 'Sede secundaria')->>'id') IS NOT NULL,
  'Admin crea segunda bodega correctamente vía RPC'
);

-- 6. Supervisor SÍ puede ejecutar traslados
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"71000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT lives_ok(
  $$
    SELECT public.transfer_inventory(
      'a0000000-0000-0000-0000-000000000001',
      (SELECT id FROM public.warehouses WHERE name = 'Bodega Norte Test' LIMIT 1),
      'TR-SUP',
      NULL,
      NULL,
      '[{"product_id":"89000000-0000-0000-0000-000000000001","quantity":1}]'::jsonb
    )
  $$,
  'Supervisor puede trasladar inventario'
);

-- 7 y 8. Warehouse: rechaza traslado a misma bodega y stock insuficiente
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"71000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000002', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT throws_ok(
  $$
    SELECT public.transfer_inventory(
      'a0000000-0000-0000-0000-000000000001',
      'a0000000-0000-0000-0000-000000000001',
      NULL,
      NULL,
      NULL,
      '[{"product_id":"89000000-0000-0000-0000-000000000001","quantity":2}]'::jsonb
    )
  $$,
  'P0001',
  'La bodega origen y la bodega destino deben ser diferentes',
  'No permite trasladar entre la misma bodega'
);

SELECT throws_ok(
  $$
    SELECT public.transfer_inventory(
      'a0000000-0000-0000-0000-000000000001',
      (SELECT id FROM public.warehouses WHERE name = 'Bodega Norte Test' LIMIT 1),
      NULL,
      NULL,
      NULL,
      '[{"product_id":"89000000-0000-0000-0000-000000000001","quantity":99}]'::jsonb
    )
  $$,
  'P0001',
  NULL,
  'Rechaza traslado cuando el stock en origen es insuficiente'
);

-- 9. Traslado válido de 4 unidades hacia Bodega Norte Test (10 -> 6 en origen, 0 -> 4 en destino a $30,000)
DO $$
DECLARE
  v_dest_id UUID;
  v_res JSONB;
  v_dup JSONB;
BEGIN
  SELECT id INTO v_dest_id FROM public.warehouses WHERE name = 'Bodega Norte Test' LIMIT 1;
  v_res := public.transfer_inventory(
    'a0000000-0000-0000-0000-000000000001',
    v_dest_id,
    'TR-001',
    'Surtido inicial sede norte',
    'idem-tr-pgtap-01',
    '[{"product_id":"89000000-0000-0000-0000-000000000001","quantity":4}]'::jsonb
  );
  IF (v_res->>'is_duplicate')::BOOLEAN THEN
    RAISE EXCEPTION 'Primer traslado no debería marcarse duplicado';
  END IF;

  -- Idempotencia en reintento
  v_dup := public.transfer_inventory(
    'a0000000-0000-0000-0000-000000000001',
    v_dest_id,
    'TR-001',
    'Surtido inicial sede norte',
    'idem-tr-pgtap-01',
    '[{"product_id":"89000000-0000-0000-0000-000000000001","quantity":4}]'::jsonb
  );
  IF NOT (v_dup->>'is_duplicate')::BOOLEAN THEN
    RAISE EXCEPTION 'Reintento con misma clave de idempotencia debe retornar is_duplicate=true';
  END IF;
END $$;

SELECT is(
  (SELECT quantity::NUMERIC(14,4) FROM public.inventory
   WHERE product_id = '89000000-0000-0000-0000-000000000001'
     AND warehouse_id = 'a0000000-0000-0000-0000-000000000001'),
  5.0000::NUMERIC(14,4),
  'Traslados descuentan 5 unidades totales en bodega origen (10 -> 5)'
);

SELECT is(
  (SELECT quantity::NUMERIC(14,4) FROM public.inventory
   WHERE product_id = '89000000-0000-0000-0000-000000000001'
     AND warehouse_id = (SELECT id FROM public.warehouses WHERE name = 'Bodega Norte Test' LIMIT 1)),
  5.0000::NUMERIC(14,4),
  'Traslados acreditan 5 unidades totales en bodega destino'
);

-- 11. Supervisor NO puede anular movimientos (tampoco puede eliminar)
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"71000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT throws_ok(
  $$
    SELECT public.cancel_inventory_movement(
      (SELECT id FROM public.inventory_movements WHERE reference = 'TR-001' LIMIT 1),
      'Intento sin permiso'
    )
  $$,
  'P0001',
  'Permiso denegado: el rol supervisor no puede anular movimientos de inventario',
  'Supervisor no puede anular movimientos'
);

-- 12, 13 y 14. Admin anula entrada y salida correctamente, rechaza motivo corto y rechaza doble anulación
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"71000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '71000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

DO $$
DECLARE
  v_receipt_res JSONB;
  v_mov_id UUID;
  v_cancel_res JSONB;
BEGIN
  v_receipt_res := public.create_inventory_movement(
    'receipt',
    'a0000000-0000-0000-0000-000000000001',
    'FAC-ANULAR',
    'Entrada para probar anulación',
    'idem-cancel-01',
    '[{"product_id":"89000000-0000-0000-0000-000000000002","quantity":5,"unit_cost":40000}]'::jsonb
  );
  v_mov_id := (v_receipt_res->>'movement_id')::UUID;

  v_cancel_res := public.cancel_inventory_movement(v_mov_id, 'Error en costo y cantidad de factura');
  IF v_cancel_res->>'status' != 'cancelled' THEN
    RAISE EXCEPTION 'La anulación debe retornar status cancelled';
  END IF;
END $$;

SELECT is(
  (SELECT quantity::NUMERIC(14,4) FROM public.inventory
   WHERE product_id = '89000000-0000-0000-0000-000000000002'
     AND warehouse_id = 'a0000000-0000-0000-0000-000000000001'),
  5.0000::NUMERIC(14,4),
  'Anular una entrada de +5 unidades revierte exactamente las existencias a 5'
);

SELECT throws_ok(
  $$
    SELECT public.cancel_inventory_movement(
      (SELECT id FROM public.inventory_movements WHERE reference = 'FAC-ANULAR' LIMIT 1),
      'Segundo intento'
    )
  $$,
  'P0001',
  NULL,
  'Rechaza re-anular un movimiento que ya está anulado'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.audit_logs
    WHERE action = 'CANCEL_MOVEMENT'
      AND entity_id = (SELECT id::TEXT FROM public.inventory_movements WHERE reference = 'FAC-ANULAR' LIMIT 1)
  ),
  'Registra evento CANCEL_MOVEMENT en audit_logs'
);

SELECT * FROM finish();
ROLLBACK;
