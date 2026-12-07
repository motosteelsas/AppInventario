declare const __dirname: string;
declare function require(moduleName: string): any;

const fs = require("fs") as {
  existsSync(p: string): boolean;
  readFileSync(p: string, encoding: "utf8"): string;
};
const path = require("path") as {
  resolve(...parts: string[]): string;
  join(...parts: string[]): string;
};

const ROOT = path.resolve(__dirname, "../..");

describe("Etapa 7: Validación contractual de escenarios Maestro (.maestro/)", () => {
  const maestroDir = path.join(ROOT, ".maestro");
  const expectedFlows = [
    "01_login_and_session.yaml",
    "02_navigation_and_inventory.yaml",
    "03_create_product_variants.yaml",
    "04_register_movements.yaml",
    "05_offline_recovery.yaml",
  ];

  it("config.yaml referencia los 5 flujos y coincide el appId con app.json (Android/iOS)", () => {
    const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, "app.json"), "utf8"));
    const expectedAppId = "com.motosteel.inventory";

    expect(appJson.expo.android.package).toBe(expectedAppId);
    expect(appJson.expo.ios.bundleIdentifier).toBe(expectedAppId);

    const configYaml = fs.readFileSync(path.join(maestroDir, "config.yaml"), "utf8");
    for (const flow of expectedFlows) {
      expect(configYaml).toContain(flow);
      expect(fs.existsSync(path.join(maestroDir, flow))).toBe(true);
    }
  });

  it("ningún flujo depende de coordenadas absolutas ni expone credenciales reales", () => {
    for (const flow of expectedFlows) {
      const content = fs.readFileSync(path.join(maestroDir, flow), "utf8");
      expect(content).toContain("appId: com.motosteel.inventory");
      expect(content).not.toMatch(/point:\s*["']?\d+/i);
      expect(content).not.toMatch(/\b\d+%\s*,\s*\d+%/);
      expect(content).not.toMatch(/supabase\.co/i);
      expect(content).not.toMatch(/sb_secret_|eyJ[a-zA-Z0-9_-]{10,}/);
    }
  });

  it("el flujo offline valida el texto exacto de OfflineBanner y recuperación determinista", () => {
    const offlineYaml = fs.readFileSync(
      path.join(maestroDir, "05_offline_recovery.yaml"),
      "utf8"
    );
    const bannerSource = fs.readFileSync(
      path.join(ROOT, "src/components/OfflineBanner.tsx"),
      "utf8"
    );

    const bannerText = "Sin conexión a internet • Operaciones de inventario deshabilitadas";
    expect(bannerSource).toContain(bannerText);
    expect(offlineYaml).toContain(bannerText);
    expect(offlineYaml).toContain("setAirplaneMode: enabled");
    expect(offlineYaml).toContain("setAirplaneMode: disabled");
  });
});
