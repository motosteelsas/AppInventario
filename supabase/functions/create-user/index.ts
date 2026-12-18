import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function getCorsHeaders() {
  const allowedOrigin = Deno.env.get("ALLOWED_ORIGIN")?.trim() || "*";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Vary": "Origin",
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export async function handleCreateUser(
  req: Request,
  createClientFn: typeof createClient = createClient
): Promise<Response> {
  const corsHeaders = getCorsHeaders();

  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return jsonResponse(
        { error: "Falta cabecera de autenticación" },
        401,
        corsHeaders
      );
    }

    // Cliente para validar al usuario que hace la petición
    const clientUser = createClientFn(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user: caller },
      error: userError,
    } = await clientUser.auth.getUser();
    if (userError || !caller) {
      return jsonResponse({ error: "No autenticado" }, 401, corsHeaders);
    }

    // Cliente administrativo (solo en el servidor de la Edge Function)
    const adminClient = createClientFn(supabaseUrl, supabaseServiceKey);

    const { data: callerProfile, error: profileError } = await adminClient
      .from("profiles")
      .select("role, is_active")
      .eq("id", caller.id)
      .single();

    if (profileError || !callerProfile || !callerProfile.is_active) {
      return jsonResponse(
        { error: "Usuario inactivo o sin perfil" },
        403,
        corsHeaders
      );
    }

    let payload: Record<string, unknown>;
    try {
      payload = await req.json();
    } catch {
      return jsonResponse(
        { error: "Cuerpo de solicitud JSON inválido" },
        400,
        corsHeaders
      );
    }

    const email = String(payload?.email ?? "").trim().toLowerCase();
    const password = typeof payload?.password === "string" ? payload.password : "";
    const fullName = String(payload?.full_name ?? "").trim();
    const role = String(payload?.role ?? "").trim();

    if (!email || !password || !fullName || !role) {
      return jsonResponse({ error: "Campos incompletos" }, 400, corsHeaders);
    }

    // Regla estricta: únicamente el Administrador puede crear usuarios
    if (callerProfile.role !== "admin") {
      return jsonResponse(
        { error: "Permiso denegado: solo el Administrador puede crear usuarios" },
        403,
        corsHeaders
      );
    }

    if (!EMAIL_REGEX.test(email)) {
      return jsonResponse(
        { error: "El correo electrónico no tiene un formato válido" },
        400,
        corsHeaders
      );
    }

    if (fullName.length < 2) {
      return jsonResponse(
        { error: "El nombre completo debe tener al menos 2 caracteres" },
        400,
        corsHeaders
      );
    }

    if (password.length < 6) {
      return jsonResponse(
        { error: "La contraseña debe tener al menos 6 caracteres" },
        400,
        corsHeaders
      );
    }

    if (role !== "admin" && role !== "supervisor" && role !== "warehouse") {
      return jsonResponse({ error: "Rol no permitido" }, 400, corsHeaders);
    }

    // Crear usuario en Auth
    const { data: newUser, error: createError } =
      await adminClient.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

    if (createError) {
      return jsonResponse({ error: createError.message }, 400, corsHeaders);
    }

    // Garantizar explícitamente el rol seleccionado en public.profiles
    const { error: profileUpsertError } = await adminClient
      .from("profiles")
      .upsert(
        {
          id: newUser.user.id,
          email: newUser.user.email ?? email,
          full_name: fullName,
          role,
          is_active: true,
        },
        { onConflict: "id" }
      );

    if (profileUpsertError) {
      return jsonResponse(
        {
          error:
            "Usuario creado en autenticación pero falló la asignación del rol en perfil: " +
            profileUpsertError.message,
        },
        500,
        corsHeaders
      );
    }

    // Registrar en auditoría
    await adminClient.from("audit_logs").insert({
      user_id: caller.id,
      action: "ADMIN_CREATE_USER",
      entity_type: "profiles",
      entity_id: newUser.user.id,
      new_values: { email, full_name: fullName, role },
    });

    return jsonResponse(
      {
        id: newUser.user.id,
        email: newUser.user.email,
        full_name: fullName,
        role,
      },
      200,
      corsHeaders
    );
  } catch (err: any) {
    return jsonResponse(
      { error: err?.message || "Error interno del servidor" },
      500,
      corsHeaders
    );
  }
}

if (import.meta.main) {
  serve((req: Request) => handleCreateUser(req));
}
