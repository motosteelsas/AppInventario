-- Función y trigger para crear automáticamente el perfil cuando un usuario se registra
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
    -- Contar usuarios existentes: solo el primer usuario del sistema es admin por defecto.
    -- Nunca confiar en raw_user_meta_data->>'role' enviado desde el cliente.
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
        COALESCE(NULLIF(TRIM(COALESCE(new.raw_user_meta_data->>'full_name', '')), ''), split_part(new.email, '@', 1)),
        v_role,
        true,
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE
    SET
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        role = public.profiles.role,
        updated_at = NOW();

    RETURN new;
END;
$$;

-- Vincular trigger a la tabla auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Eliminar políticas inseguras previas si llegaron a ejecutarse manualmente
DROP POLICY IF EXISTS "profiles_self_insert_policy" ON public.profiles;
DROP POLICY IF EXISTS "profiles_self_update_policy" ON public.profiles;

-- Sincronizar únicamente usuarios huérfanos con el menor privilegio ('warehouse')
INSERT INTO public.profiles (id, email, full_name, role, is_active, created_at, updated_at)
SELECT
    id,
    email,
    COALESCE(NULLIF(TRIM(COALESCE(raw_user_meta_data->>'full_name', '')), ''), split_part(email, '@', 1)),
    'warehouse'::public.user_role,
    true,
    NOW(),
    NOW()
FROM auth.users
ON CONFLICT (id) DO NOTHING;
