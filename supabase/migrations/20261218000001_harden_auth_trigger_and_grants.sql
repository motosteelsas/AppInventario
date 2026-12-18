-- ==============================================================================
-- MIGRACIÓN DE SEGURIDAD (FASE 1.1):
-- 1. Endurecer handle_new_user(): nunca confiar en raw_user_meta_data->>'role'
--    proveniente del cliente en signUp() (previene escalación a 'admin').
-- 2. Restringir SELECT en public.profiles (solo propio perfil o Admin/Supervisor).
-- 3. Aplicar principio de mínimo privilegio en GRANTs SQL:
--    - Revocar privilegios de anon sobre tablas/secuencias de public.
--    - Revocar INSERT/UPDATE/DELETE/TRUNCATE de authenticated; solo SELECT
--      explícito por tabla (toda mutación pasa por RPCs SECURITY DEFINER).
-- ==============================================================================

-- 1. Trigger endurecido: ignora cualquier rol enviado en metadatos del cliente
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_role public.user_role;
    v_user_count INT;
BEGIN
    -- Únicamente el primer usuario registrado en un sistema vacío recibe 'admin'.
    -- Cualquier otro registro vía Auth entra siempre con privilegio mínimo ('warehouse').
    -- Los roles administrativos solo los asigna la Edge Function create-user vía service_role.
    SELECT COUNT(*) INTO v_user_count FROM public.profiles;

    IF v_user_count = 0 THEN
        v_role := 'admin';
    ELSE
        v_role := 'warehouse';
    END IF;

    INSERT INTO public.profiles (id, email, full_name, role, is_active, created_at, updated_at)
    VALUES (
        new.id,
        new.email,
        COALESCE(
            NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'full_name', '')), ''),
            split_part(new.email, '@', 1)
        ),
        v_role,
        true,
        now(),
        now()
    )
    ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        role = public.profiles.role,
        updated_at = now();

    RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Restringir lectura directa de public.profiles según RBAC
DROP POLICY IF EXISTS "profiles_select_policy" ON public.profiles;
CREATE POLICY "profiles_select_policy"
ON public.profiles FOR SELECT
TO authenticated
USING (
    id = auth.uid()
    OR public.current_user_role() IN ('admin', 'supervisor')
);

-- 3. Privilegios SQL mínimos (defensa en profundidad junto con RLS)
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT ON public.warehouses TO authenticated;
GRANT SELECT ON public.products TO authenticated;
GRANT SELECT ON public.inventory TO authenticated;
GRANT SELECT ON public.inventory_movements TO authenticated;
GRANT SELECT ON public.inventory_movement_items TO authenticated;
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT SELECT ON public.returns TO authenticated;
GRANT SELECT ON public.return_items TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO service_role;
