-- ==============================================================================
-- pgTAP Suite 04: Módulo de Devoluciones (Plataforma, MotoSteel | Jhon, RLS, Stock)
-- ==============================================================================
BEGIN;
SELECT plan(15);

-- Usuarios de prueba (admin, warehouse, supervisor)
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
VALUES
  ('70000000-0000-0000-0000-000000000001', 'ret-admin@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Admin Ret","role":"admin"}'::jsonb, 'authenticated', 'authenticated'),
  ('70000000-0000-0000-0000-000000000002', 'ret-wh@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Warehouse Ret","role":"warehouse"}'::jsonb, 'authenticated', 'authenticated'),
  ('70000000-0000-0000-0000-000000000003', 'ret-sup@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Supervisor Ret","role":"supervisor"}'::jsonb, 'authenticated', 'authenticated');

INSERT INTO public.profiles (id, full_name, email, role, is_active) VALUES
  ('70000000-0000-0000-0000-000000000001', 'Admin Ret', 'ret-admin@motosteel.test', 'admin', true),
  ('70000000-0000-0000-0000-000000000002', 'Warehouse Ret', 'ret-wh@motosteel.test', 'warehouse', true),
  ('70000000-0000-0000-0000-000000000003', 'Supervisor Ret', 'ret-sup@motosteel.test', 'supervisor', true)
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, is_active = true;

-- Producto de prueba con stock inicial de 10 unidades
INSERT INTO public.products (id, name, sale_price, is_active)
VALUES ('88888888-8888-4888-8888-888888888888', 'Producto Devoluciones Test', 60000, true);

INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
VALUES ('88888888-8888-4888-8888-888888888888', 'a0000000-0000-0000-0000-000000000001', 10, 30000);

SELECT has_table('public', 'returns', 'Tabla public.returns existe');
SELECT has_table('public', 'return_items', 'Tabla public.return_items existe');

-- 1. Anon NO puede leer devoluciones
SET LOCAL ROLE anon;
SELECT throws_ok(
  $$ SELECT count(*) FROM public.returns $$,
  '42501',
  NULL,
  'Usuario anónimo no puede consultar public.returns'
);

-- 2. Supervisor SÍ puede registrar devoluciones
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"70000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '70000000-0000-0000-0000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT lives_ok(
  $$ SELECT public.create_return('MotoSteel', 'Mercado Libre', 'a0000000-0000-0000-0000-000000000001', 'good', false, 'Test', null, '[{"product_id":"88888888-8888-4888-8888-888888888888","quantity":1}]'::jsonb) $$,
  'Supervisor SÍ puede registrar devoluciones'
);

-- 3. Warehouse intenta reingresar devolución de Jhon al inventario -> bloqueado por regla de negocio
SELECT set_config('request.jwt.claims', '{"sub":"70000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '70000000-0000-0000-0000-000000000002', true);

SELECT throws_ok(
  $$ SELECT public.create_return('Jhon', 'Dropi / Contraentrega', 'a0000000-0000-0000-0000-000000000001', 'good', true, 'Test Jhon', null, '[{"product_id":"88888888-8888-4888-8888-888888888888","quantity":2}]'::jsonb) $$,
  'P0001',
  'Regla de negocio: solo las devoluciones de MotoSteel pueden reingresar al inventario',
  'No permite reingresar productos de Jhon al inventario de MotoSteel'
);

-- 4. Warehouse registra devolución de Jhon sin reingreso -> stock sigue en 10
SELECT lives_ok(
  $$ SELECT public.create_return('Jhon', 'WhatsApp / Venta Directa', 'a0000000-0000-0000-0000-000000000001', 'good', false, 'Cliente canceló', null, '[{"product_id":"88888888-8888-4888-8888-888888888888","quantity":2}]'::jsonb) $$,
  'Warehouse puede registrar devolución de Jhon sin afectar inventario'
);

SELECT is(
  (SELECT quantity FROM public.inventory WHERE product_id = '88888888-8888-4888-8888-888888888888'),
  10.0000::NUMERIC,
  'Devolución de Jhon mantiene el stock de MotoSteel intacto en 10'
);

-- 5. No permite cambiar una devolución de Jhon a estado restocked
SELECT throws_ok(
  $$ SELECT public.update_return_status((SELECT id FROM public.returns WHERE owner = 'Jhon' LIMIT 1), 'restocked', null) $$,
  'P0001',
  'Regla de negocio: solo las devoluciones de MotoSteel pueden reingresar al inventario',
  'update_return_status bloquea reingreso a stock para Jhon'
);

-- 6. Sí permite marcar devolución de Jhon como delivered_to_owner
SELECT is(
  public.update_return_status((SELECT id FROM public.returns WHERE owner = 'Jhon' LIMIT 1), 'delivered_to_owner', 'Entregado a Jhon'),
  true,
  'Devolución de Jhon puede marcarse como delivered_to_owner'
);

-- 7. Devolución de MotoSteel con p_restock=true suma stock automáticamente (10 -> 13)
SELECT lives_ok(
  $$ SELECT public.create_return('MotoSteel', 'Mercado Libre', 'a0000000-0000-0000-0000-000000000001', 'good', true, 'No entregó transportadora', null, '[{"product_id":"88888888-8888-4888-8888-888888888888","quantity":3}]'::jsonb) $$,
  'MotoSteel con buen estado y p_restock=true registra devolución'
);

SELECT is(
  (SELECT quantity FROM public.inventory WHERE product_id = '88888888-8888-4888-8888-888888888888'),
  13.0000::NUMERIC,
  'Devolución de MotoSteel reingresada incrementa existencias de 10 a 13'
);

-- 8. Verifica que no hay inserts directos permitidos desde cliente sobre public.returns
SELECT throws_ok(
  $$ INSERT INTO public.returns (owner, platform, warehouse_id, user_id) VALUES ('MotoSteel', 'Mercado Libre', 'a0000000-0000-0000-0000-000000000001', '70000000-0000-0000-0000-000000000002') $$,
  '42501',
  NULL,
  'RLS impide INSERT directo sobre public.returns'
);

-- 9. Auditoría registrada para CREATE_RETURN (consultada como Admin)
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"70000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '70000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT ok(
  EXISTS (SELECT 1 FROM public.audit_logs WHERE action = 'CREATE_RETURN' AND entity_type = 'returns'),
  'CREATE_RETURN queda registrado en audit_logs'
);

-- 10. get_returns RPC filtra en servidor por texto de producto y soporta paginación
SELECT is(
  (SELECT count(*)::INTEGER FROM public.get_returns(NULL, NULL, NULL, 'Devoluciones Test', NULL, NULL, 10, 0)),
  3,
  'get_returns encuentra las 3 devoluciones al filtrar por nombre de producto'
);

SELECT is(
  (SELECT count(*)::INTEGER FROM public.get_returns('MotoSteel', NULL, NULL, NULL, NULL, NULL, 1, 0)),
  1,
  'get_returns respeta p_limit=1 al paginar'
);

SELECT * FROM finish();
ROLLBACK;
