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
    -- Contar usuarios existentes: el primer usuario del sistema es admin
    SELECT COUNT(*) INTO v_user_count FROM public.profiles;
    IF v_user_count = 0 THEN
        v_role := 'admin';
    ELSE
        -- Si viene un rol en los metadatos y es válido, usarlo; de lo contrario 'warehouse'
        v_role := COALESCE(
            NULLIF(new.raw_user_meta_data->>'role', '')::public.user_role,
            'admin' -- Por defecto durante configuración inicial
        );
    END IF;

    INSERT INTO public.profiles (id, email, full_name, role, is_active, created_at, updated_at)
    VALUES (
        new.id,
        new.email,
        COALESCE(new.raw_user_meta_data->>'full_name', 'Usuario Moto Steel'),
        v_role,
        true,
        NOW(),
        NOW()
    )
    ON CONFLICT (id) DO UPDATE
    SET 
        email = EXCLUDED.email,
        full_name = EXCLUDED.full_name,
        is_active = true;

    RETURN new;
END;
$$;

-- Vincular trigger a la tabla auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Permitir también que el propio usuario autenticado pueda insertar/actualizar su perfil
DROP POLICY IF EXISTS "profiles_self_insert_policy" ON public.profiles;
CREATE POLICY "profiles_self_insert_policy" 
    ON public.profiles FOR INSERT 
    TO authenticated 
    WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_self_update_policy" ON public.profiles;
CREATE POLICY "profiles_self_update_policy" 
    ON public.profiles FOR UPDATE 
    TO authenticated 
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

-- Sincronizar perfiles existentes que hayan quedado huérfanos
INSERT INTO public.profiles (id, email, full_name, role, is_active, created_at, updated_at)
SELECT 
    id, 
    email, 
    COALESCE(raw_user_meta_data->>'full_name', 'Administrador Moto Steel'), 
    'admin'::public.user_role, 
    true, 
    NOW(), 
    NOW()
FROM auth.users
ON CONFLICT (id) DO UPDATE
SET role = 'admin', is_active = true;
