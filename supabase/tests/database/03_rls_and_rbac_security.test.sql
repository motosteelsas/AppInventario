-- ==============================================================================
-- pgTAP Suite 03: Seguridad, RLS y Matriz RBAC (anon, inactive, warehouse, supervisor, admin)
-- Verifica políticas RLS reales SIN utilizar service_role
-- ==============================================================================
BEGIN;
SELECT plan(29);

-- Crear 4 usuarios controlados (admin, supervisor, warehouse, e inactivo)
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
VALUES
  ('10000000-0000-0000-0000-000000000001', 'admin-sec@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Admin Sec","role":"admin"}'::jsonb, 'authenticated', 'authenticated'),
  ('20000000-0000-0000-0000-000000000002', 'sup-sec@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Supervisor Sec","role":"supervisor"}'::jsonb, 'authenticated', 'authenticated'),
  ('30000000-0000-0000-0000-000000000003', 'wh-sec@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Warehouse Sec","role":"warehouse"}'::jsonb, 'authenticated', 'authenticated'),
  ('40000000-0000-0000-0000-000000000004', 'inactive-sec@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Inactive Sec","role":"warehouse"}'::jsonb, 'authenticated', 'authenticated');

INSERT INTO public.profiles (id, full_name, email, role, is_active) VALUES
  ('10000000-0000-0000-0000-000000000001', 'Admin Sec', 'admin-sec@motosteel.test', 'admin', true),
  ('20000000-0000-0000-0000-000000000002', 'Supervisor Sec', 'sup-sec@motosteel.test', 'supervisor', true),
  ('30000000-0000-0000-0000-000000000003', 'Warehouse Sec', 'wh-sec@motosteel.test', 'warehouse', true),
  ('40000000-0000-0000-0000-000000000004', 'Inactive Sec', 'inactive-sec@motosteel.test', 'warehouse', false)
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, is_active = EXCLUDED.is_active;

-- Crear un producto base, inventario inicial y un log de auditoría
INSERT INTO public.products (id, name, sale_price, is_active)
VALUES ('99999999-9999-9999-9999-999999999999', 'Producto Seguridad RLS', 50000, true);

INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
VALUES ('99999999-9999-9999-9999-999999999999', 'a0000000-0000-0000-0000-000000000001', 10, 20000);

INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id, new_values)
VALUES ('10000000-0000-0000-0000-000000000001', 'TEST_AUDIT', 'products', '99999999-9999-9999-9999-999999999999', '{}'::jsonb);

-- ==============================================================================
-- A. USUARIO SIN SESIÓN (anon)
-- ==============================================================================
SELECT set_config('request.jwt.claims', '{"role":"anon"}', true);
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT set_config('request.jwt.claim.role', 'anon', true);
SET LOCAL ROLE anon;

SELECT throws_ok(
  $$ SELECT COUNT(*)::INT FROM public.inventory $$,
  '42501',
  NULL,
  'anon no puede consultar registros de inventory'
);

SELECT throws_ok(
  $$ SELECT COUNT(*)::INT FROM public.products $$,
  '42501',
  NULL,
  'anon no puede consultar registros de products'
);

SELECT throws_ok(
  $$ SELECT COUNT(*)::INT FROM public.profiles $$,
  '42501',
  NULL,
  'anon no puede consultar registros de profiles'
);

SELECT throws_ok(
  $$ SELECT COUNT(*)::INT FROM public.audit_logs $$,
  '42501',
  NULL,
  'anon no puede consultar audit_logs'
);

SELECT throws_ok(
  $$ SELECT public.create_product('Producto Anon', NULL, 1000, 500, 1, NULL) $$,
  'P0001',
  NULL,
  'anon es rechazado por create_product (No autenticado)'
);

-- ==============================================================================
-- B. USUARIO INACTIVO (JWT válido pero is_active = false)
-- ==============================================================================
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"40000000-0000-0000-0000-000000000004","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '40000000-0000-0000-0000-000000000004', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT throws_ok(
  $$ SELECT public.create_product('Producto Inactivo Fail', NULL, 1000, 500, 1, NULL) $$,
  'P0001',
  NULL,
  'Usuario inactivo es bloqueado en create_product aunque tenga JWT válido'
);

-- ==============================================================================
-- C. ROL WAREHOUSE (Personal de Bodega)
-- ==============================================================================
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"30000000-0000-0000-0000-000000000003","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT lives_ok(
  $$ SELECT public.create_product('Producto Bodega OK', NULL, 25000, 12000, 5, 'Negra') $$,
  'warehouse puede crear productos vía RPC'
);

SELECT lives_ok(
  $$ SELECT public.update_product('99999999-9999-9999-9999-999999999999', 'Producto Seguridad Editado WH', NULL, 55000, NULL) $$,
  'warehouse SÍ puede editar datos de productos vía RPC'
);

SELECT throws_ok(
  $$
    INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
    VALUES ('99999999-9999-9999-9999-999999999999', 'a0000000-0000-0000-0000-000000000001', 999, 1)
  $$,
  '42501',
  NULL,
  'RLS bloquea INSERT directo en inventory para warehouse'
);

SELECT throws_ok(
  $$
    INSERT INTO public.warehouses (name, description, is_active)
    VALUES ('Bodega Clandestina', 'No autorizada', true)
  $$,
  '42501',
  NULL,
  'RLS bloquea INSERT directo en warehouses para warehouse'
);

SELECT throws_ok(
  $$
    INSERT INTO public.inventory_movements (movement_type, warehouse_id, user_id, status)
    VALUES ('receipt', 'a0000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000003', 'completed')
  $$,
  '42501',
  NULL,
  'RLS bloquea INSERT directo en inventory_movements para warehouse'
);

SELECT is(
  (SELECT COUNT(*)::INT FROM public.audit_logs),
  0,
  'RLS impide que warehouse lea audit_logs'
);

SELECT throws_ok(
  $$ SELECT public.update_user_role('20000000-0000-0000-0000-000000000002', 'warehouse') $$,
  'P0001',
  NULL,
  'warehouse NO puede cambiar roles de usuarios'
);

SELECT is(
  (SELECT COUNT(*)::INT FROM public.profiles),
  1,
  'warehouse solo puede consultar su propio perfil en profiles (no correos ni roles ajenos)'
);

SELECT throws_ok(
  $$ DELETE FROM public.profiles WHERE id = '10000000-0000-0000-0000-000000000001' $$,
  '42501',
  NULL,
  'warehouse no tiene privilegio DELETE directo sobre profiles'
);

-- ==============================================================================
-- D. ROL SUPERVISOR
-- ==============================================================================
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"20000000-0000-0000-0000-000000000002","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-000000000002', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT ok(
  (SELECT COUNT(*)::INT FROM public.audit_logs) >= 1,
  'supervisor SÍ puede consultar audit_logs vía RLS'
);

SELECT lives_ok(
  $$ SELECT public.create_product('Producto Supervisor OK', NULL, 20000, 10000, 1, NULL) $$,
  'supervisor SÍ puede crear productos vía RPC'
);

SELECT throws_ok(
  $$ SELECT public.delete_product('99999999-9999-9999-9999-999999999999') $$,
  'P0001',
  NULL,
  'supervisor NO puede eliminar productos'
);

SELECT throws_ok(
  $$
    INSERT INTO public.warehouses (name, description, is_active)
    VALUES ('Bodega Supervisor Fail', 'No autorizada', true)
  $$,
  '42501',
  NULL,
  'RLS bloquea INSERT directo en warehouses para supervisor'
);

SELECT lives_ok(
  $$
    SELECT public.create_inventory_movement(
      'receipt',
      'a0000000-0000-0000-0000-000000000001',
      'SUP-OK',
      'Permitido para supervisor',
      'idem-sup-ok',
      jsonb_build_array(jsonb_build_object('product_id', '99999999-9999-9999-9999-999999999999', 'quantity', 2, 'unit_cost', 1000))
    )
  $$,
  'supervisor SÍ puede registrar movimientos de inventario'
);

SELECT throws_ok(
  $$ SELECT public.update_user_role('30000000-0000-0000-0000-000000000003', 'admin') $$,
  'P0001',
  NULL,
  'supervisor NO puede modificar roles de usuarios'
);

SELECT throws_ok(
  $$ SELECT public.deactivate_user('10000000-0000-0000-0000-000000000001') $$,
  'P0001',
  NULL,
  'supervisor NO puede desactivar a un Administrador'
);

SELECT throws_ok(
  $$ SELECT public.update_user_role('30000000-0000-0000-0000-000000000003', 'supervisor') $$,
  'P0001',
  NULL,
  'supervisor NO puede editar usuarios (solo Administrador)'
);

-- ==============================================================================
-- E. ROL ADMIN (Reglas de autoprotección, último admin e inmutabilidad directa)
-- ==============================================================================
RESET ROLE;
SELECT set_config('request.jwt.claims', '{"sub":"10000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

SELECT throws_ok(
  $$ SELECT public.update_user_role('10000000-0000-0000-0000-000000000001', 'supervisor') $$,
  'P0001',
  NULL,
  'admin NO puede modificar su propio rol'
);

SELECT throws_ok(
  $$ SELECT public.deactivate_user('10000000-0000-0000-0000-000000000001') $$,
  'P0001',
  NULL,
  'admin NO puede desactivar su propia cuenta'
);

SELECT throws_ok(
  $$
    UPDATE public.inventory SET quantity = 9999 WHERE product_id = '99999999-9999-9999-9999-999999999999'
  $$,
  '42501',
  NULL,
  'Privilegios mínimos y RLS bloquean UPDATE directo en inventory incluso como admin'
);

SELECT is(
  (SELECT quantity FROM public.inventory WHERE product_id = '99999999-9999-9999-9999-999999999999'),
  12.0000::NUMERIC,
  'RLS protege inventory incluso frente a UPDATE directo ejecutado como admin'
);

SELECT throws_ok(
  $$
    INSERT INTO public.audit_logs (user_id, action, entity_type, entity_id)
    VALUES ('10000000-0000-0000-0000-000000000001', 'FORGED_AUDIT', 'products', 'x')
  $$,
  '42501',
  NULL,
  'RLS bloquea INSERT directo en audit_logs incluso para admin (inmutabilidad)'
);

-- ==============================================================================
-- F. TRIGGER handle_new_user(): anti-escalación de privilegios desde cliente
-- ==============================================================================
RESET ROLE;
INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
VALUES (
  '50000000-0000-0000-0000-000000000005',
  'attacker-signup@motosteel.test',
  crypt('Pass123!', gen_salt('bf')),
  now(),
  '{"full_name":"Attacker","role":"admin"}'::jsonb,
  'authenticated',
  'authenticated'
);

SELECT is(
  (SELECT role::TEXT FROM public.profiles WHERE id = '50000000-0000-0000-0000-000000000005'),
  'warehouse',
  'handle_new_user() ignora raw_user_meta_data->>role=admin y asigna warehouse'
);

SELECT * FROM finish();
ROLLBACK;
