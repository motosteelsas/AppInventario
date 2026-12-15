-- ==============================================================================
-- pgTAP Suite 06: Marca, Referencia de Moto y Restricción Anti-Duplicados
-- ==============================================================================
BEGIN;
SELECT plan(10);

INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
VALUES
  ('72000000-0000-0000-0000-000000000001', 'brand-admin@motosteel.test', crypt('Pass123!', gen_salt('bf')), now(), '{"full_name":"Admin Brand","role":"admin"}'::jsonb, 'authenticated', 'authenticated')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, full_name, email, role, is_active) VALUES
  ('72000000-0000-0000-0000-000000000001', 'Admin Brand', 'brand-admin@motosteel.test', 'admin', true)
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, is_active = true;

-- 1 y 2. Verificar columnas brand, motorcycle_reference e índice único
SELECT has_column('public', 'products', 'brand', 'Columna brand existe en products');
SELECT has_column('public', 'products', 'motorcycle_reference', 'Columna motorcycle_reference existe en products');
SELECT has_index('public', 'products', 'idx_products_unique_active_identity', 'Índice único anti-duplicados existe');

-- Autenticar como admin
SELECT set_config('request.jwt.claims', '{"sub":"72000000-0000-0000-0000-000000000001","role":"authenticated"}', true);
SELECT set_config('request.jwt.claim.sub', '72000000-0000-0000-0000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SET LOCAL ROLE authenticated;

-- 4. Crear producto con marca y referencia de moto
SELECT is(
  public.create_product('Pastillas Freno', NULL, 45000, 22000, 5, 'Cerámica', 'Bajaj', 'Pulsar NS 200')->>'brand',
  'Bajaj',
  'create_product almacena brand correctamente'
);

-- 5. Rechaza duplicado exacto (case-insensitive y sin espacios extra)
SELECT throws_ok(
  $$ SELECT public.create_product('  pastillas freno ', NULL, 45000, 22000, 1, 'cerámica', 'bajaj', 'pulsar ns 200') $$,
  'P0001',
  'Ya existe un producto activo con el mismo nombre, marca, referencia de moto y variación',
  'Rechaza crear artículo activo duplicado con misma marca, moto y variación'
);

-- 6. Permite el mismo nombre y variación para otra moto diferente
SELECT is(
  public.create_product('Pastillas Freno', NULL, 48000, 24000, 4, 'Cerámica', 'Yamaha', 'FZ 2.0')->>'motorcycle_reference',
  'FZ 2.0',
  'Permite registrar el mismo artículo y variación para otra referencia de moto'
);

-- 7. create_product_with_variants asigna marca y referencia a todas las variaciones
SELECT is(
  jsonb_array_length(
    public.create_product_with_variants(
      'Manigueta Racing',
      '[{"variant":"Negra","initial_cost":30000,"sale_price":55000,"initial_quantity":3},{"variant":"Dorada","initial_cost":30000,"sale_price":55000,"initial_quantity":2}]'::jsonb,
      'Suzuki',
      'Gixxer 150'
    )
  ),
  2,
  'create_product_with_variants crea múltiples variaciones con marca y referencia'
);

-- 8. get_inventory encuentra productos al buscar por referencia de moto
SELECT is(
  (SELECT count(*)::INT FROM public.get_inventory(NULL, 'Gixxer 150')),
  2,
  'get_inventory filtra correctamente por motorcycle_reference'
);

-- 9. get_inventory encuentra productos al buscar por marca
SELECT ok(
  (SELECT count(*) FROM public.get_inventory(NULL, 'Bajaj') WHERE product_name = 'Pastillas Freno') = 1,
  'get_inventory filtra correctamente por brand'
);

-- 10. Permite recrear producto después de eliminación lógica
SELECT ok(
  (
    SELECT public.delete_product(id)
    FROM public.products
    WHERE name = 'Pastillas Freno' AND brand = 'Bajaj' AND motorcycle_reference = 'Pulsar NS 200'
    LIMIT 1
  )
  AND (public.create_product('Pastillas Freno', NULL, 45000, 22000, 2, 'Cerámica', 'Bajaj', 'Pulsar NS 200')->>'id') IS NOT NULL,
  'Permite recrear producto tras eliminación lógica del anterior'
);

SELECT * FROM finish();
ROLLBACK;
