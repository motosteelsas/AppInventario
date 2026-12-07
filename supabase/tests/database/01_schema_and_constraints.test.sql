-- ==============================================================================
-- pgTAP Suite 01: Esquema, Integridad Referencial, Constraints CHECK y RLS activo
-- ==============================================================================
BEGIN;
SELECT plan(18);

-- 1. Existencia de las 7 tablas del esquema de inventario
SELECT has_table('public', 'profiles', 'Tabla profiles existe');
SELECT has_table('public', 'warehouses', 'Tabla warehouses existe');
SELECT has_table('public', 'products', 'Tabla products existe');
SELECT has_table('public', 'inventory', 'Tabla inventory existe');
SELECT has_table('public', 'inventory_movements', 'Tabla inventory_movements existe');
SELECT has_table('public', 'inventory_movement_items', 'Tabla inventory_movement_items existe');
SELECT has_table('public', 'audit_logs', 'Tabla audit_logs existe');

-- 2. RLS habilitado en todas las tablas críticas
SELECT results_eq(
  $$
    SELECT COUNT(*)::INT
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND c.relname IN (
        'profiles', 'warehouses', 'products', 'inventory',
        'inventory_movements', 'inventory_movement_items', 'audit_logs'
      )
      AND c.relrowsecurity = true
  $$,
  ARRAY[7],
  'RLS está habilitado en las 7 tablas públicas'
);

-- 3. Existencia de funciones RPC críticas
SELECT has_function('public', 'create_product', 'RPC create_product existe');
SELECT has_function('public', 'create_product_with_variants', 'RPC create_product_with_variants existe');
SELECT has_function('public', 'update_product', 'RPC update_product existe');
SELECT has_function('public', 'delete_product', 'RPC delete_product existe');
SELECT has_function('public', 'create_inventory_movement', 'RPC create_inventory_movement existe');
SELECT has_function('public', 'get_inventory', 'RPC get_inventory existe');

-- 4. Restricciones CHECK (no-negatividad de stock y costo promedio)
INSERT INTO public.products (id, name, sale_price, is_active)
VALUES ('11111111-1111-1111-1111-111111111111', 'Producto Constraint Test', 50000, true);

SELECT throws_ok(
  $$
    INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
    VALUES (
      '11111111-1111-1111-1111-111111111111',
      'a0000000-0000-0000-0000-000000000001',
      -1,
      10000
    )
  $$,
  '23514',
  NULL,
  'CHECK (quantity >= 0) bloquea inserción de stock negativo'
);

SELECT throws_ok(
  $$
    INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
    VALUES (
      '11111111-1111-1111-1111-111111111111',
      'a0000000-0000-0000-0000-000000000001',
      5,
      -500
    )
  $$,
  '23514',
  NULL,
  'CHECK (average_cost >= 0) bloquea costo promedio negativo'
);

-- 5. Restricción UNIQUE (product_id, warehouse_id)
INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
VALUES (
  '11111111-1111-1111-1111-111111111111',
  'a0000000-0000-0000-0000-000000000001',
  5,
  20000
);

SELECT throws_ok(
  $$
    INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
    VALUES (
      '11111111-1111-1111-1111-111111111111',
      'a0000000-0000-0000-0000-000000000001',
      3,
      20000
    )
  $$,
  '23505',
  NULL,
  'UNIQUE (product_id, warehouse_id) evita duplicidad de inventario'
);

-- 6. Integridad referencial ON DELETE RESTRICT
SELECT throws_ok(
  $$ DELETE FROM public.products WHERE id = '11111111-1111-1111-1111-111111111111' $$,
  '23503',
  NULL,
  'ON DELETE RESTRICT impide borrar físicamente un producto con inventario asociado'
);

SELECT * FROM finish();
ROLLBACK;
