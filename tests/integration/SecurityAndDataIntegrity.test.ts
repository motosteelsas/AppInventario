declare const __dirname: string;
declare function require(moduleName: string): any;

interface DirEntry {
  name: string;
  isDirectory(): boolean;
}

const fs = require("fs") as {
  existsSync(p: string): boolean;
  readdirSync(p: string, opts?: { withFileTypes?: boolean }): any[];
  readFileSync(p: string, encoding: "utf8"): string;
};
const path = require("path") as {
  resolve(...parts: string[]): string;
  join(...parts: string[]): string;
};

const ROOT = path.resolve(__dirname, "../..");

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }) as DirEntry[]) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".git") continue;
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

describe("Integración Etapa 4 y 5: Verificación de Seguridad, RLS y Contratos de Base de Datos", () => {
  it("ningún archivo del frontend (app/ ni src/) contiene SUPABASE_SERVICE_ROLE_KEY", () => {
    const clientFiles = [
      ...collectFiles(path.join(ROOT, "app"), [".ts", ".tsx", ".js", ".jsx"]),
      ...collectFiles(path.join(ROOT, "src"), [".ts", ".tsx", ".js", ".jsx"]),
    ];

    expect(clientFiles.length).toBeGreaterThan(20);

    for (const file of clientFiles) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toMatch(/SUPABASE_SERVICE_ROLE_KEY/);
      expect(content).not.toMatch(/sb_secret_/);
    }
  });

  it("el esquema inicial activa RLS en todas las tablas y prohíbe mutaciones directas en inventory, movimientos y auditoría", () => {
    const schemaSql = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/20261126000001_initial_schema.sql"),
      "utf8"
    );

    const tables = [
      "profiles",
      "warehouses",
      "products",
      "inventory",
      "inventory_movements",
      "inventory_movement_items",
      "audit_logs",
    ];

    for (const table of tables) {
      expect(schemaSql).toContain(
        `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`
      );
    }

    // Restricciones estrictas de no-negatividad
    expect(schemaSql).toContain("CHECK (quantity >= 0)");
    expect(schemaSql).toContain("CHECK (average_cost >= 0)");
    expect(schemaSql).toContain("UNIQUE (product_id, warehouse_id)");
  });

  it("las RPC transaccionales aplican bloqueos FOR UPDATE ordenados y validan roles antes de mutar", () => {
    const rpcSql = fs.readFileSync(
      path.join(ROOT, "supabase/migrations/20261126000002_rpc_functions.sql"),
      "utf8"
    );

    // Bloqueo ordenado para evitar deadlocks y condiciones de carrera
    expect(rpcSql).toMatch(/ORDER BY id\s+FOR UPDATE/);
    expect(rpcSql).toContain("FOR UPDATE");

    // Validación de autenticación y roles
    expect(rpcSql).toContain("v_user_id := auth.uid();");
    expect(rpcSql).toContain("v_user_role NOT IN ('admin', 'warehouse')");
    expect(rpcSql).toContain("v_user_role != 'admin'");

    // Reglas de autoprotección y último administrador activo
    expect(rpcSql).toContain("no puedes modificar tu propio rol");
    expect(rpcSql).toContain("no puedes desactivar tu propia cuenta");
    expect(rpcSql).toContain("último Administrador activo");
  });

  it("el cliente frontend realiza todas las mutaciones de negocio vía RPC o Edge Functions autenticadas", () => {
    const serviceFiles = collectFiles(path.join(ROOT, "src/features"), [".ts"]);
    expect(serviceFiles.length).toBeGreaterThanOrEqual(4);

    // Ningún servicio de cliente hace .insert/.update/.delete directo sobre inventory, movements o audit_logs
    for (const file of serviceFiles) {
      const content = fs.readFileSync(file, "utf8");
      expect(content).not.toMatch(/\.from\(["']inventory["']\)\.(insert|update|delete|upsert)/);
      expect(content).not.toMatch(/\.from\(["']inventory_movements["']\)\.(insert|update|delete|upsert)/);
      expect(content).not.toMatch(/\.from\(["']audit_logs["']\)\.(insert|update|delete|upsert)/);
      expect(content).not.toMatch(/\.from\(["']returns["']\)\.(insert|update|delete|upsert)/);
      expect(content).not.toMatch(/\.from\(["']return_items["']\)\.(insert|update|delete|upsert)/);
    }
  });

  it("las suites pgTAP cubren esquema, transacciones, costo promedio, concurrencia, RLS y RBAC sin service_role", () => {
    const dbTestDir = path.join(ROOT, "supabase/tests/database");
    const files = fs.readdirSync(dbTestDir);

    expect(files).toContain("01_schema_and_constraints.test.sql");
    expect(files).toContain("02_inventory_transactions_and_costs.test.sql");
    expect(files).toContain("03_rls_and_rbac_security.test.sql");
    expect(files).toContain("run_concurrency_test.sh");

    const rlsTestSql = fs.readFileSync(
      path.join(dbTestDir, "03_rls_and_rbac_security.test.sql"),
      "utf8"
    );
    expect(rlsTestSql).toContain("SET LOCAL ROLE anon;");
    expect(rlsTestSql).toContain("SET LOCAL ROLE authenticated;");
    expect(rlsTestSql).not.toContain("SET LOCAL ROLE service_role");
  });
});
