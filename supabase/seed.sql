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
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (id, full_name, email, role, is_active)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
        new.email,
        COALESCE((new.raw_user_meta_data->>'role')::user_role, 'warehouse'::user_role),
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
