import {
  getHomeRouteForRole,
  getUnauthorizedRedirectRoute,
  hasPermission,
} from "@/constants/permissions";

describe("permissions matrix & route guards", () => {
  it("concede acceso completo al rol admin", () => {
    expect(hasPermission("admin", "navigation:admin")).toBe(true);
    expect(hasPermission("admin", "users:create")).toBe(true);
    expect(hasPermission("admin", "users:manage")).toBe(true);
    expect(hasPermission("admin", "products:delete")).toBe(true);
    expect(hasPermission("admin", "inventory:cancel_movement")).toBe(true);
    expect(hasPermission("admin", "reports:view")).toBe(true);
  });

  it("permite lectura y operación al rol supervisor sin creación/gestión de usuarios ni eliminaciones", () => {
    expect(hasPermission("supervisor", "navigation:admin")).toBe(true);
    expect(hasPermission("supervisor", "users:view")).toBe(true);
    expect(hasPermission("supervisor", "audit:view")).toBe(true);
    expect(hasPermission("supervisor", "reports:view")).toBe(true);
    expect(hasPermission("supervisor", "products:edit")).toBe(true);
    expect(hasPermission("supervisor", "users:create")).toBe(false);
    expect(hasPermission("supervisor", "users:manage")).toBe(false);
    expect(hasPermission("supervisor", "products:delete")).toBe(false);
    expect(hasPermission("supervisor", "inventory:cancel_movement")).toBe(false);
  });

  it("restringe el rol warehouse a operación de inventario, productos y devoluciones", () => {
    expect(hasPermission("warehouse", "products:create")).toBe(true);
    expect(hasPermission("warehouse", "products:delete")).toBe(true);
    expect(hasPermission("warehouse", "inventory:operate")).toBe(true);
    expect(hasPermission("warehouse", "inventory:cancel_movement")).toBe(true);
    expect(hasPermission("warehouse", "returns:operate")).toBe(true);
    expect(hasPermission("warehouse", "navigation:admin")).toBe(false);
    expect(hasPermission("warehouse", "users:view")).toBe(false);
    expect(hasPermission("warehouse", "audit:view")).toBe(false);
    expect(hasPermission("warehouse", "reports:view")).toBe(false);
  });

  it("deniega permisos cuando el rol es null o undefined", () => {
    expect(hasPermission(null, "products:create")).toBe(false);
    expect(hasPermission(undefined, "users:view")).toBe(false);
  });

  it("resuelve rutas iniciales y redirecciones por grupo según rol", () => {
    expect(getHomeRouteForRole("admin")).toBe("/(admin)");
    expect(getHomeRouteForRole("supervisor")).toBe("/(supervisor)");
    expect(getHomeRouteForRole("warehouse")).toBe("/products");

    expect(getUnauthorizedRedirectRoute("warehouse", "(admin)")).toBe("/products");
    expect(getUnauthorizedRedirectRoute("warehouse", "users")).toBe("/products");
    expect(getUnauthorizedRedirectRoute("warehouse", "reports")).toBe("/products");
    expect(getUnauthorizedRedirectRoute("warehouse", "products")).toBeNull();

    expect(getUnauthorizedRedirectRoute("supervisor", "(admin)")).toBe("/(supervisor)");
    expect(getUnauthorizedRedirectRoute("supervisor", "(supervisor)")).toBeNull();
    expect(getUnauthorizedRedirectRoute("admin", "(admin)")).toBeNull();
  });
});
