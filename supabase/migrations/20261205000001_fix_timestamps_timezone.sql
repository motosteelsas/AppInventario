-- ==============================================================================
-- MIGRACIÓN: Corregir desfase de -5 horas en TIMESTAMPTZ
-- Causa: usar timezone('America/Bogota', now()) en columnas TIMESTAMPTZ
-- restaba 5 horas en PostgreSQL (guardándolas como UTC) y luego el navegador
-- en Colombia restaba otras 5 horas al mostrarlas.
-- Solución: usar now() nativo en todas las columnas TIMESTAMPTZ y RPCs.
-- ==============================================================================

-- 1. Corregir los valores DEFAULT de todas las tablas
ALTER TABLE public.profiles
  ALTER COLUMN created_at SET DEFAULT now(),
  ALTER COLUMN updated_at SET DEFAULT now();

ALTER TABLE public.warehouses
  ALTER COLUMN created_at SET DEFAULT now();

ALTER TABLE public.products
  ALTER COLUMN created_at SET DEFAULT now(),
  ALTER COLUMN updated_at SET DEFAULT now();

ALTER TABLE public.inventory
  ALTER COLUMN updated_at SET DEFAULT now();

ALTER TABLE public.inventory_movements
  ALTER COLUMN created_at SET DEFAULT now();

ALTER TABLE public.audit_logs
  ALTER COLUMN created_at SET DEFAULT now();

-- 2. Actualizar automáticamente todas las funciones RPC que usaban timezone('America/Bogota', now())
DO $$
DECLARE
    r RECORD;
    v_def TEXT;
BEGIN
    FOR r IN
        SELECT oid, proname
        FROM pg_proc
        WHERE pronamespace = 'public'::regnamespace
          AND prosrc LIKE '%America/Bogota%'
    LOOP
        v_def := pg_get_functiondef(r.oid);
        v_def := replace(v_def, 'timezone(''America/Bogota'', now())', 'now()');
        v_def := replace(v_def, 'timezone(''America/Bogota''::text, now())', 'now()');
        EXECUTE v_def;
    END LOOP;
END;
$$;

-- 3. Corregir los registros ya existentes que quedaron guardados con -5 horas de desfase
UPDATE public.products
SET created_at = created_at + INTERVAL '5 hours',
    updated_at = updated_at + INTERVAL '5 hours';

UPDATE public.inventory
SET updated_at = updated_at + INTERVAL '5 hours';

UPDATE public.inventory_movements
SET created_at = created_at + INTERVAL '5 hours';

UPDATE public.audit_logs
SET created_at = created_at + INTERVAL '5 hours';
