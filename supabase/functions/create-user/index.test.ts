import {
  assertEquals,
  assertExists,
} from "https://deno.land/std@0.168.0/testing/asserts.ts";
import { handleCreateUser } from "./index.ts";

// Helper que construye clientes Supabase de prueba sin usar credenciales reales
function buildMockCreateClient(options: {
  callerUser?: { id: string } | null;
  callerError?: Error | null;
  callerProfile?: { role: string; is_active: boolean } | null;
  createUserResult?: { data: any; error: any };
  onProfileUpsert?: (row: any) => void;
  onAuditInsert?: (row: any) => void;
}) {
  let callIndex = 0;
  return ((_url: string, _key: string) => {
    callIndex++;
    if (callIndex === 1) {
      // Cliente de usuario (verifica JWT)
      return {
        auth: {
          getUser: async () => ({
            data: { user: options.callerUser ?? null },
            error: options.callerError ?? null,
          }),
        },
      };
    }

    // Cliente servidor (verifica perfil, crea Auth user y registra auditoría)
    return {
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                single: async () => ({
                  data: options.callerProfile ?? null,
                  error: options.callerProfile ? null : new Error("Not found"),
                }),
              }),
            }),
            upsert: async (row: any) => {
              options.onProfileUpsert?.(row);
              return { data: row, error: null };
            },
          };
        }
        if (table === "audit_logs") {
          return {
            insert: async (row: any) => {
              options.onAuditInsert?.(row);
              return { data: row, error: null };
            },
          };
        }
        return {};
      },
      auth: {
        admin: {
          createUser: async (payload: any) =>
            options.createUserResult ?? {
              data: { user: { id: "new-user-uuid", email: payload.email } },
              error: null,
            },
        },
      },
    };
  }) as any;
}

function setupTestEnv() {
  Deno.env.set("SUPABASE_URL", "http://127.0.0.1:54321");
  Deno.env.set("SUPABASE_ANON_KEY", "test-anon-key");
  Deno.env.set("SUPABASE_SERVICE_ROLE_KEY", "test-service-key");
}

Deno.test("OPTIONS responde 200 ok con cabeceras CORS", async () => {
  const req = new Request("http://localhost/create-user", { method: "OPTIONS" });
  const res = await handleCreateUser(req);
  assertEquals(res.status, 200);
  assertEquals(await res.text(), "ok");
  assertEquals(res.headers.get("Access-Control-Allow-Origin"), "*");
});

Deno.test("Rechaza con 401 si falta la cabecera Authorization", async () => {
  setupTestEnv();
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    body: JSON.stringify({}),
  });
  const res = await handleCreateUser(req, buildMockCreateClient({}));
  assertEquals(res.status, 401);
  const body = await res.json();
  assertEquals(body.error, "Falta cabecera de autenticación");
});

Deno.test("Rechaza con 401 si el JWT no corresponde a un usuario válido", async () => {
  setupTestEnv();
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer invalid-token" },
    body: JSON.stringify({}),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({ callerUser: null, callerError: new Error("invalid jwt") })
  );
  assertEquals(res.status, 401);
});

Deno.test("Rechaza con 403 si el usuario solicitante está inactivo", async () => {
  setupTestEnv();
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer token" },
    body: JSON.stringify({
      email: "nuevo@motosteel.test",
      password: "Password123!",
      full_name: "Nuevo",
      role: "warehouse",
    }),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({
      callerUser: { id: "caller-1" },
      callerProfile: { role: "admin", is_active: false },
    })
  );
  assertEquals(res.status, 403);
});

Deno.test("Rechaza con 403 cuando un usuario warehouse intenta crear cuentas", async () => {
  setupTestEnv();
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer wh-token" },
    body: JSON.stringify({
      email: "otro@motosteel.test",
      password: "Password123!",
      full_name: "Otro Operador",
      role: "warehouse",
    }),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({
      callerUser: { id: "wh-1" },
      callerProfile: { role: "warehouse", is_active: true },
    })
  );
  assertEquals(res.status, 403);
});

Deno.test("Rechaza con 403 cuando un supervisor intenta crear un administrador", async () => {
  setupTestEnv();
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer sup-token" },
    body: JSON.stringify({
      email: "hacker-admin@motosteel.test",
      password: "Password123!",
      full_name: "Falso Admin",
      role: "admin",
    }),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({
      callerUser: { id: "sup-1" },
      callerProfile: { role: "supervisor", is_active: true },
    })
  );
  assertEquals(res.status, 403);
  const body = await res.json();
  assertEquals(body.error, "Permiso denegado: solo el Administrador puede crear usuarios");
});

Deno.test("Rechaza con 400 si faltan campos obligatorios en el cuerpo", async () => {
  setupTestEnv();
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer admin-token" },
    body: JSON.stringify({ email: "solo-email@motosteel.test" }),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({
      callerUser: { id: "admin-1" },
      callerProfile: { role: "admin", is_active: true },
    })
  );
  assertEquals(res.status, 400);
});

Deno.test("Rechaza con 403 cuando un supervisor intenta crear un usuario warehouse", async () => {
  setupTestEnv();
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer sup-token" },
    body: JSON.stringify({
      email: "operador@motosteel.test",
      password: "Password123!",
      full_name: "Operador Nuevo",
      role: "warehouse",
    }),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({
      callerUser: { id: "sup-1" },
      callerProfile: { role: "supervisor", is_active: true },
    })
  );
  assertEquals(res.status, 403);
  const body = await res.json();
  assertEquals(body.error, "Permiso denegado: solo el Administrador puede crear usuarios");
});

Deno.test("Permite a un admin crear otro admin y asigna rol exacto en profiles + auditoría", async () => {
  setupTestEnv();
  let auditRecord: any = null;
  let upsertedProfile: any = null;
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer admin-token" },
    body: JSON.stringify({
      email: "admin2@motosteel.test",
      password: "Password123!",
      full_name: "Segundo Admin",
      role: "admin",
    }),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({
      callerUser: { id: "admin-1" },
      callerProfile: { role: "admin", is_active: true },
      onProfileUpsert: (row) => {
        upsertedProfile = row;
      },
      onAuditInsert: (row) => {
        auditRecord = row;
      },
    })
  );
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.role, "admin");
  assertExists(upsertedProfile);
  assertEquals(upsertedProfile.role, "admin");
  assertEquals(auditRecord.action, "ADMIN_CREATE_USER");
});

Deno.test("Permite a un admin crear usuario supervisor y bodega asignando el rol exacto en profiles", async () => {
  setupTestEnv();
  let upsertedProfile: any = null;
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer admin-token" },
    body: JSON.stringify({
      email: "sup-nuevo@motosteel.test",
      password: "Password123!",
      full_name: "Supervisor Nuevo",
      role: "supervisor",
    }),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({
      callerUser: { id: "admin-1" },
      callerProfile: { role: "admin", is_active: true },
      onProfileUpsert: (row) => {
        upsertedProfile = row;
      },
    })
  );
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.role, "supervisor");
  assertExists(upsertedProfile);
  assertEquals(upsertedProfile.role, "supervisor");
});

Deno.test("Retorna 400 sin registrar auditoría si Supabase Auth rechaza la creación", async () => {
  setupTestEnv();
  let auditCalled = false;
  const req = new Request("http://localhost/create-user", {
    method: "POST",
    headers: { Authorization: "Bearer admin-token" },
    body: JSON.stringify({
      email: "duplicado@motosteel.test",
      password: "Password123!",
      full_name: "Duplicado",
      role: "warehouse",
    }),
  });
  const res = await handleCreateUser(
    req,
    buildMockCreateClient({
      callerUser: { id: "admin-1" },
      callerProfile: { role: "admin", is_active: true },
      createUserResult: { data: null, error: { message: "User already registered" } },
      onAuditInsert: () => {
        auditCalled = true;
      },
    })
  );
  assertEquals(res.status, 400);
  const body = await res.json();
  assertEquals(body.error, "User already registered");
  assertEquals(auditCalled, false);
});

Deno.test("Rechaza con 400 correo inválido, contraseña corta (< 6) o JSON malformado", async () => {
  setupTestEnv();
  const makeAdminClient = () =>
    buildMockCreateClient({
      callerUser: { id: "admin-1" },
      callerProfile: { role: "admin", is_active: true },
    });

  const badEmailRes = await handleCreateUser(
    new Request("http://localhost/create-user", {
      method: "POST",
      headers: { Authorization: "Bearer admin-token" },
      body: JSON.stringify({
        email: "no-es-correo",
        password: "Password123!",
        full_name: "Operador",
        role: "warehouse",
      }),
    }),
    makeAdminClient()
  );
  assertEquals(badEmailRes.status, 400);

  const shortPassRes = await handleCreateUser(
    new Request("http://localhost/create-user", {
      method: "POST",
      headers: { Authorization: "Bearer admin-token" },
      body: JSON.stringify({
        email: "ok@motosteel.test",
        password: "123",
        full_name: "Operador",
        role: "warehouse",
      }),
    }),
    makeAdminClient()
  );
  assertEquals(shortPassRes.status, 400);

  const badJsonRes = await handleCreateUser(
    new Request("http://localhost/create-user", {
      method: "POST",
      headers: { Authorization: "Bearer admin-token" },
      body: "{json-roto",
    }),
    makeAdminClient()
  );
  assertEquals(badJsonRes.status, 400);
});

Deno.test("Respeta ALLOWED_ORIGIN para cabeceras CORS cuando está configurado", async () => {
  setupTestEnv();
  Deno.env.set("ALLOWED_ORIGIN", "https://moto-steel.vercel.app");
  try {
    const res = await handleCreateUser(
      new Request("http://localhost/create-user", { method: "OPTIONS" })
    );
    assertEquals(res.status, 200);
    assertEquals(
      res.headers.get("Access-Control-Allow-Origin"),
      "https://moto-steel.vercel.app"
    );
  } finally {
    Deno.env.delete("ALLOWED_ORIGIN");
  }
});
