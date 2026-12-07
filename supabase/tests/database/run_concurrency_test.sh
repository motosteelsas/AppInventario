#!/usr/bin/env bash
# ==============================================================================
# Prueba real de concurrencia (dos sesiones simultáneas PostgreSQL)
# Verifica que el bloqueo FOR UPDATE en create_inventory_movement impide que
# dos retiros concurrentes (8 + 5 unidades sobre stock de 10) generen saldo negativo.
# Uso: DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/postgres" bash supabase/tests/database/run_concurrency_test.sh
# ==============================================================================
set -euo pipefail

DB_URL="${DATABASE_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
USER_ID="cccccccc-cccc-cccc-cccc-cccccccccccc"
PROD_ID="dddddddd-dddd-dddd-dddd-dddddddddddd"
WH_ID="a0000000-0000-0000-0000-000000000001"

cleanup() {
  psql "$DB_URL" -v ON_ERROR_STOP=0 -q <<SQL
    DELETE FROM public.inventory_movement_items WHERE product_id = '$PROD_ID';
    DELETE FROM public.inventory_movements WHERE reference LIKE 'CONC-TEST-%';
    DELETE FROM public.inventory WHERE product_id = '$PROD_ID';
    DELETE FROM public.audit_logs WHERE entity_id = '$PROD_ID' OR user_id = '$USER_ID';
    DELETE FROM public.products WHERE id = '$PROD_ID';
    DELETE FROM public.profiles WHERE id = '$USER_ID';
    DELETE FROM auth.users WHERE id = '$USER_ID';
SQL
}
trap cleanup EXIT

echo "[Concurrency Test] Preparando escenario con 10 unidades iniciales..."
psql "$DB_URL" -v ON_ERROR_STOP=1 -q <<SQL
  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_user_meta_data, aud, role)
  VALUES ('$USER_ID', 'conc@motosteel.test', crypt('Test123!', gen_salt('bf')), now(), '{"full_name":"Conc Test","role":"admin"}'::jsonb, 'authenticated', 'authenticated')
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.profiles (id, full_name, email, role, is_active)
  VALUES ('$USER_ID', 'Conc Test', 'conc@motosteel.test', 'admin', true)
  ON CONFLICT (id) DO UPDATE SET role = 'admin', is_active = true;

  INSERT INTO public.products (id, name, sale_price, is_active)
  VALUES ('$PROD_ID', 'Producto Concurrencia FOR UPDATE', 50000, true)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.inventory (product_id, warehouse_id, quantity, average_cost)
  VALUES ('$PROD_ID', '$WH_ID', 10, 20000)
  ON CONFLICT (product_id, warehouse_id) DO UPDATE SET quantity = 10, average_cost = 20000;
SQL

echo "[Concurrency Test] Lanzando 2 sesiones simultáneas: Sesión A retira 8, Sesión B retira 5..."

run_session() {
  local qty="$1"
  local ref="$2"
  local idem="$3"
  psql "$DB_URL" -v ON_ERROR_STOP=1 -q <<SQL
    BEGIN;
    SELECT set_config('request.jwt.claims', '{"sub":"$USER_ID","role":"authenticated"}', true);
    SELECT set_config('request.jwt.claim.sub', '$USER_ID', true);
    SELECT set_config('request.jwt.claim.role', 'authenticated', true);
    SET LOCAL ROLE authenticated;
    SELECT public.create_inventory_movement(
      'issue',
      '$WH_ID',
      '$ref',
      'Retiro concurrente',
      '$idem',
      jsonb_build_array(jsonb_build_object('product_id', '$PROD_ID', 'quantity', $qty))
    );
    COMMIT;
SQL
}

set +e
run_session 8 "CONC-TEST-A" "idem-conc-a-$$" >/tmp/conc_a.log 2>&1 &
PID_A=$!
run_session 5 "CONC-TEST-B" "idem-conc-b-$$" >/tmp/conc_b.log 2>&1 &
PID_B=$!

wait "$PID_A"
STATUS_A=$?
wait "$PID_B"
STATUS_B=$?
set -e

FINAL_QTY=$(psql "$DB_URL" -t -A -c "SELECT quantity::INT FROM public.inventory WHERE product_id = '$PROD_ID' AND warehouse_id = '$WH_ID';")

echo "[Concurrency Test] Sesión A (8 und) exit=$STATUS_A | Sesión B (5 und) exit=$STATUS_B | Stock final=$FINAL_QTY"

# Exactamente una sesión debe triunfar (exit 0) y la otra debe fallar (exit != 0)
if [[ ($STATUS_A -eq 0 && $STATUS_B -ne 0 && "$FINAL_QTY" -eq 2) || ($STATUS_A -ne 0 && $STATUS_B -eq 0 && "$FINAL_QTY" -eq 5) ]]; then
  echo "[Concurrency Test] PASÓ: FOR UPDATE serializó correctamente ambos retiros sin stock negativo."
  exit 0
else
  echo "[Concurrency Test] FALLÓ: resultado inconsistente!"
  cat /tmp/conc_a.log /tmp/conc_b.log || true
  exit 1
fi
