# Edge Function: admin-create-user
#
# Para la creación de usuarios con roles específicos (Administrador, Supervisor o Personal de bodega)
# respetando la directriz de seguridad:
# "Las operaciones privilegiadas de administración de Supabase Auth deben ejecutarse mediante Supabase Edge Functions
# o un backend confiable que valide la sesión y los permisos del usuario.
# Nunca incluyas SUPABASE_SERVICE_ROLE_KEY dentro de la aplicación móvil."
#
# Esta Edge Function recibe:
# - Header: Authorization (Bearer token del actor)
# - Body: { email, password, full_name, role }
#
# Valida:
# 1. Que el actor esté autenticado y activo.
# 2. Si el actor es 'admin', puede crear usuarios con roles 'admin', 'supervisor' o 'warehouse'.
# 3. Si el actor es 'supervisor', solo puede crear usuarios 'supervisor' o 'warehouse' (nunca 'admin').
# 4. Crea el usuario en auth.admin.createUser con sus metadatos y rol.
# 5. Registra el evento en audit_logs.
