import { Page, Route } from "@playwright/test";

export type TestRole = "admin" | "supervisor" | "warehouse";

export interface MockState {
  currentRole: TestRole;
  products: Array<{
    id: string;
    name: string;
    variant: string | null;
    description: string | null;
    sale_price: number;
    quantity: number;
    average_cost: number;
    is_active: boolean;
    warehouse_id: string;
    warehouse_name: string;
    created_at: string;
    updated_at: string;
  }>;
  movements: Array<{
    id: string;
    movement_number: number;
    movement_type: "receipt" | "issue" | "adjustment_in" | "adjustment_out";
    warehouse_id: string;
    warehouse_name: string;
    user_id: string;
    user_name: string;
    reference: string | null;
    notes: string | null;
    status: string;
    created_at: string;
    items: Array<{
      id: string;
      product_id: string;
      product_name: string;
      quantity: number;
      unit_cost: number;
      total_cost: number;
    }>;
  }>;
  users: Array<{
    id: string;
    email: string;
    full_name: string;
    role: TestRole;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  }>;
}

export const E2E_CONFIG = {
  useMocks: process.env.E2E_USE_MOCKS !== "false",
  adminEmail: process.env.E2E_ADMIN_EMAIL || "admin.e2e@motosteel.test",
  adminPassword: process.env.E2E_ADMIN_PASSWORD || "TestPassword123!",
  supervisorEmail: process.env.E2E_SUPERVISOR_EMAIL || "supervisor.e2e@motosteel.test",
  supervisorPassword: process.env.E2E_SUPERVISOR_PASSWORD || "TestPassword123!",
  warehouseEmail: process.env.E2E_WAREHOUSE_EMAIL || "bodega.e2e@motosteel.test",
  warehousePassword: process.env.E2E_WAREHOUSE_PASSWORD || "TestPassword123!",
};

export function createInitialMockState(role: TestRole = "admin"): MockState {
  const now = "2026-12-05T15:30:00.000Z";
  return {
    currentRole: role,
    products: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        name: "Bomba delantera 3D",
        variant: "Negro-Cromado",
        description: null,
        sale_price: 80000,
        quantity: 10,
        average_cost: 45000,
        is_active: true,
        warehouse_id: "a0000000-0000-0000-0000-000000000001",
        warehouse_name: "Bodega Principal Moto Steel",
        created_at: now,
        updated_at: now,
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        name: "Bomba delantera 3D",
        variant: "Negro-Azul",
        description: null,
        sale_price: 80000,
        quantity: 5,
        average_cost: 45000,
        is_active: true,
        warehouse_id: "a0000000-0000-0000-0000-000000000001",
        warehouse_name: "Bodega Principal Moto Steel",
        created_at: now,
        updated_at: now,
      },
    ],
    movements: [
      {
        id: "33333333-3333-4333-8333-333333333333",
        movement_number: 1,
        movement_type: "receipt",
        warehouse_id: "a0000000-0000-0000-0000-000000000001",
        warehouse_name: "Bodega Principal Moto Steel",
        user_id: "u-admin-e2e",
        user_name: "Admin E2E",
        reference: "INVENTARIO_INICIAL",
        notes: "Stock inicial de prueba",
        status: "completed",
        created_at: now,
        items: [
          {
            id: "mi-1",
            product_id: "11111111-1111-4111-8111-111111111111",
            product_name: "Bomba delantera 3D",
            quantity: 10,
            unit_cost: 45000,
            total_cost: 450000,
          },
        ],
      },
    ],
    users: [
      {
        id: "u-admin-e2e",
        email: E2E_CONFIG.adminEmail,
        full_name: "Admin E2E",
        role: "admin",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "u-sup-e2e",
        email: E2E_CONFIG.supervisorEmail,
        full_name: "Supervisor E2E",
        role: "supervisor",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "u-wh-e2e",
        email: E2E_CONFIG.warehouseEmail,
        full_name: "Operador E2E",
        role: "warehouse",
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ],
  };
}

/**
 * Intercepta únicamente las llamadas a Supabase cuando E2E_USE_MOCKS=true
 * para garantizar 0 escrituras o efectos colaterales sobre producción.
 */
export async function setupSafeSupabaseMock(page: Page, state: MockState) {
  if (!E2E_CONFIG.useMocks) return;

  const activeUser = () =>
    state.users.find((u) => u.role === state.currentRole) || state.users[0];

  await page.route("**/auth/v1/**", async (route: Route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes("/token") && method === "POST") {
      const body = route.request().postDataJSON() || {};
      const matched = state.users.find(
        (u) => u.email.toLowerCase() === String(body.email || "").toLowerCase()
      );
      if (!matched || body.password === "WRONG_PASS") {
        await route.fulfill({
          status: 400,
          contentType: "application/json",
          body: JSON.stringify({
            error: "invalid_grant",
            error_code: "invalid_credentials",
            error_description: "Invalid login credentials",
            msg: "Invalid login credentials",
            message: "Invalid login credentials",
          }),
        });
        return;
      }
      state.currentRole = matched.role;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: `mock-jwt-${matched.role}`,
          token_type: "bearer",
          expires_in: 3600,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          refresh_token: `mock-refresh-${matched.role}`,
          user: {
            id: matched.id,
            email: matched.email,
            aud: "authenticated",
            role: "authenticated",
            user_metadata: { full_name: matched.full_name, role: matched.role },
          },
        }),
      });
      return;
    }

    if (url.includes("/logout")) {
      await route.fulfill({ status: 204, body: "" });
      return;
    }

    if (url.includes("/user")) {
      const u = activeUser();
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: u.id,
          email: u.email,
          aud: "authenticated",
          role: "authenticated",
        }),
      });
      return;
    }

    await route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  });

  await page.route("**/rest/v1/**", async (route: Route) => {
    const url = route.request().url();
    const method = route.request().method();

    // RPCs
    if (url.includes("/rpc/get_inventory_summary")) {
      const active = state.products.filter((p) => p.is_active);
      const totalUnits = active.reduce((s, p) => s + p.quantity, 0);
      const totalValue = active.reduce((s, p) => s + p.quantity * p.average_cost, 0);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          total_products: active.length,
          total_units: totalUnits,
          total_value: totalValue,
          recent_receipts_count: state.movements.filter((m) => m.movement_type === "receipt").length,
          recent_issues_count: state.movements.filter((m) => m.movement_type === "issue").length,
        }),
      });
      return;
    }

    if (url.includes("/rpc/get_inventory")) {
      const body = route.request().postDataJSON() || {};
      const q = String(body.p_search || "").toLowerCase();
      const filtered = state.products
        .filter((p) => p.is_active)
        .filter(
          (p) =>
            !q ||
            p.name.toLowerCase().includes(q) ||
            (p.variant || "").toLowerCase().includes(q)
        )
        .map((p) => ({
          product_id: p.id,
          product_name: p.name,
          product_variant: p.variant,
          product_description: p.description,
          sale_price: p.sale_price,
          warehouse_id: p.warehouse_id,
          warehouse_name: p.warehouse_name,
          quantity: p.quantity,
          average_cost: p.average_cost,
          total_value: p.quantity * p.average_cost,
          updated_at: p.updated_at,
        }));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(filtered),
      });
      return;
    }

    if (url.includes("/rpc/create_product_with_variants")) {
      const body = route.request().postDataJSON() || {};
      const created: any[] = [];
      for (const v of body.p_variants || []) {
        const prod = {
          id: `v-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          name: body.p_name,
          variant: v.variant,
          description: null,
          sale_price: Number(v.sale_price || 0),
          quantity: Number(v.initial_quantity || 0),
          average_cost: Number(v.initial_cost || 0),
          is_active: true,
          warehouse_id: "a0000000-0000-0000-0000-000000000001",
          warehouse_name: "Bodega Principal Moto Steel",
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        state.products.push(prod);
        created.push(prod);
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(created),
      });
      return;
    }

    if (url.includes("/rpc/create_product")) {
      const body = route.request().postDataJSON() || {};
      const prod = {
        id: `p-${Date.now()}`,
        name: body.p_name,
        variant: body.p_variant || null,
        description: body.p_description || null,
        sale_price: Number(body.p_sale_price || 0),
        quantity: Number(body.p_initial_quantity || 0),
        average_cost: Number(body.p_initial_cost || 0),
        is_active: true,
        warehouse_id: "a0000000-0000-0000-0000-000000000001",
        warehouse_name: "Bodega Principal Moto Steel",
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      state.products.push(prod);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(prod),
      });
      return;
    }

    if (url.includes("/rpc/update_product")) {
      const body = route.request().postDataJSON() || {};
      const target = state.products.find((p) => p.id === body.p_id);
      if (target) {
        target.name = body.p_name;
        target.variant = body.p_variant ?? target.variant;
        target.sale_price = Number(body.p_sale_price ?? target.sale_price);
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(target || {}),
      });
      return;
    }

    if (url.includes("/rpc/delete_product")) {
      const body = route.request().postDataJSON() || {};
      const target = state.products.find((p) => p.id === body.p_id);
      if (target) target.is_active = false;
      await route.fulfill({ status: 200, contentType: "application/json", body: "true" });
      return;
    }

    if (url.includes("/rpc/get_product_movements")) {
      const body = route.request().postDataJSON() || {};
      const items = state.movements.flatMap((m) =>
        m.items
          .filter((i) => i.product_id === body.p_product_id)
          .map((i) => ({
            movement_id: m.id,
            movement_number: m.movement_number,
            movement_type: m.movement_type,
            quantity: i.quantity,
            unit_cost: i.unit_cost,
            total_cost: i.total_cost,
            notes: m.notes,
            created_at: m.created_at,
          }))
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(items),
      });
      return;
    }

    if (url.includes("/rpc/create_inventory_movement")) {
      const body = route.request().postDataJSON() || {};
      const nextNum = state.movements.length + 1;
      const newItems = (body.p_items || []).map((it: any, idx: number) => {
        const prod = state.products.find((p) => p.id === it.product_id);
        const qty = Number(it.quantity);
        let unitCost = Number(it.unit_cost || prod?.average_cost || 0);
        if (prod) {
          if (body.p_movement_type === "receipt" || body.p_movement_type === "adjustment_in") {
            const newTotalQty = prod.quantity + qty;
            prod.average_cost =
              newTotalQty > 0
                ? (prod.quantity * prod.average_cost + qty * unitCost) / newTotalQty
                : unitCost;
            prod.quantity = newTotalQty;
          } else {
            prod.quantity = Math.max(0, prod.quantity - qty);
            unitCost = prod.average_cost;
          }
        }
        return {
          id: `mi-${Date.now()}-${idx}`,
          product_id: it.product_id,
          product_name: prod?.name || "Producto",
          quantity: qty,
          unit_cost: unitCost,
          total_cost: qty * unitCost,
        };
      });
      const mov = {
        id: `mov-${Date.now()}`,
        movement_number: nextNum,
        movement_type: body.p_movement_type,
        warehouse_id: body.p_warehouse_id,
        warehouse_name: "Bodega Principal Moto Steel",
        user_id: activeUser().id,
        user_name: activeUser().full_name,
        reference: body.p_reference || null,
        notes: body.p_notes || null,
        status: "completed",
        created_at: new Date().toISOString(),
        items: newItems,
      };
      state.movements.unshift(mov);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ movement_id: mov.id, movement_number: mov.movement_number }),
      });
      return;
    }

    // Tablas directas (SELECT)
    if (url.includes("/profiles")) {
      if (url.includes("id=eq.")) {
        const idParam = decodeURIComponent(url.split("id=eq.")[1].split("&")[0]);
        const found = state.users.find((u) => u.id === idParam) || activeUser();
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(found),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.users),
      });
      return;
    }

    if (url.includes("/warehouses")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "a0000000-0000-0000-0000-000000000001",
          name: "Bodega Principal Moto Steel",
          description: "Bodega central",
          is_active: true,
        }),
      });
      return;
    }

    if (url.includes("/products") && method === "GET") {
      if (url.includes("id=eq.")) {
        const idParam = decodeURIComponent(url.split("id=eq.")[1].split("&")[0]);
        const found = state.products.find((p) => p.id === idParam);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(found || null),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(state.products),
      });
      return;
    }

    if (url.includes("/inventory_movements")) {
      const formatted = state.movements.map((m) => ({
        ...m,
        warehouses: { name: m.warehouse_name },
        profiles: { full_name: m.user_name, email: activeUser().email },
        inventory_movement_items: m.items.map((i) => ({
          ...i,
          products: { name: i.product_name },
        })),
      }));
      if (url.includes("id=eq.")) {
        const idParam = decodeURIComponent(url.split("id=eq.")[1].split("&")[0]);
        const found = formatted.find((m) => m.id === idParam);
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify(found || null),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify(formatted),
      });
      return;
    }

    if (url.includes("/audit_logs")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          {
            id: "audit-1",
            user_id: "u-admin-e2e",
            action: "CREATE_PRODUCT",
            entity_type: "products",
            entity_id: "11111111-1111-4111-8111-111111111111",
            old_values: null,
            new_values: { name: "Bomba delantera 3D" },
            created_at: "2026-12-05T15:30:00.000Z",
            profiles: { full_name: "Admin E2E" },
          },
        ]),
      });
      return;
    }

    await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });
}

export async function loginAs(page: Page, email: string, password: string) {
  await page.goto("/");
  await page.getByText("Iniciar Sesión").waitFor({ state: "visible" });
  const emailInput = page.getByPlaceholder("empleado@motosteel.com");
  const passwordInput = page.getByPlaceholder("••••••••");
  await emailInput.fill(email);
  await passwordInput.fill(password);
  await page.getByText("Ingresar al Sistema").click();
}
