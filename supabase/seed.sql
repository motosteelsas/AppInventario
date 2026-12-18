-- ==============================================================================
-- MOTO STEEL INVENTORY - SEED DATA
-- ==============================================================================

-- 1. Bodega principal inicial de Moto Steel
INSERT INTO public.warehouses (id, name, description, is_active)
VALUES (
    'a0000000-0000-0000-0000-000000000001',
    'Bodega Principal Moto Steel',
    'Bodega central de almacenamiento y distribución',
    true
)
ON CONFLICT (name) DO NOTHING;

-- 2. Trigger automático para sincronizar nuevos usuarios de auth.users con profiles
-- Seguridad: solo asigna 'admin' al primer usuario; altas posteriores desde signUp quedan como 'warehouse'.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_user_count INTEGER;
    v_role public.user_role;
BEGIN
    SELECT COUNT(*) INTO v_user_count FROM public.profiles;

    IF v_user_count = 0 THEN
        v_role := 'admin'::public.user_role;
    ELSE
        v_role := 'warehouse'::public.user_role;
    END IF;

    INSERT INTO public.profiles (id, full_name, email, role, is_active)
    VALUES (
        new.id,
        COALESCE(NULLIF(TRIM(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1)),
        new.email,
        v_role,
        true
    )
    ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email;

    RETURN new;
END;
$$;

-- Vincular trigger a auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();
