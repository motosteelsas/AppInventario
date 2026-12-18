jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signInWithPassword: jest.fn(),
      signOut: jest.fn(),
      resetPasswordForEmail: jest.fn(),
      getSession: jest.fn(),
    },
    from: jest.fn(),
    rpc: jest.fn(),
  },
}));

import { supabase } from "@/lib/supabase";
import { authService } from "@/features/auth/services/authService";
import { userService } from "@/features/users/services/userService";

describe("authService y userService", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("authService", () => {
    it("normaliza el correo (trim + minúsculas) al iniciar sesión", async () => {
      (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValueOnce({
        data: { user: { id: "u-1" } },
        error: null,
      });

      await authService.signIn("  ADMIN@MotoSteel.COM  ", "secret123");

      expect(supabase.auth.signInWithPassword).toHaveBeenCalledWith({
        email: "admin@motosteel.com",
        password: "secret123",
      });
    });

    it("lanza error traducido al español si las credenciales son inválidas", async () => {
      (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValueOnce({
        data: null,
        error: new Error("Invalid login credentials"),
      });

      await expect(authService.signIn("bad@test.com", "wrong")).rejects.toThrow(
        "Credenciales inválidas. Verifique su correo y contraseña."
      );
    });

    it("retorna null si fetchUserProfile falla", async () => {
      const singleMock = jest.fn().mockResolvedValueOnce({
        data: null,
        error: new Error("RLS denied"),
      });
      const eqMock = jest.fn().mockReturnValueOnce({ single: singleMock });
      const selectMock = jest.fn().mockReturnValueOnce({ eq: eqMock });
      (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

      const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
      const profile = await authService.fetchUserProfile("u-999");
      expect(profile).toBeNull();
      consoleSpy.mockRestore();
    });
  });

  describe("userService", () => {
    it("envía JWT Bearer token al invocar la Edge Function create-user", async () => {
      (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
        data: { session: { access_token: "jwt-admin-token" } },
      });

      globalThis.fetch = jest.fn().mockResolvedValueOnce({
        ok: true,
        json: async () => ({ id: "new-u", email: "bodega@motosteel.com", role: "warehouse" }),
      }) as any;

      const res = await userService.createUser({
        email: "bodega@motosteel.com",
        password: "Password123!",
        full_name: "Operador Bodega",
        role: "warehouse",
      });

      expect(globalThis.fetch).toHaveBeenCalledWith(
        expect.stringContaining("/functions/v1/create-user"),
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer jwt-admin-token",
            "Content-Type": "application/json",
          }),
        })
      );
      expect(res.role).toBe("warehouse");
    });

    it("lanza el mensaje de error exacto cuando la Edge Function rechaza permisos (403)", async () => {
      (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
        data: { session: { access_token: "jwt-supervisor-token" } },
      });

      globalThis.fetch = jest.fn().mockResolvedValueOnce({
        ok: false,
        status: 403,
        json: async () => ({ error: "Un supervisor no puede crear administradores" }),
      }) as any;

      await expect(
        userService.createUser({
          email: "otro@motosteel.com",
          password: "Password123!",
          full_name: "Otro Admin",
          role: "admin",
        })
      ).rejects.toThrow("Un supervisor no puede crear administradores");
    });

    it("traduce Failed to fetch a un mensaje claro en español cuando falla la red o no está desplegada la Edge Function", async () => {
      (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
        data: { session: { access_token: "jwt-admin-token" } },
      });

      globalThis.fetch = jest.fn().mockRejectedValueOnce(new TypeError("Failed to fetch")) as any;

      await expect(
        userService.createUser({
          email: "bodega@motosteel.com",
          password: "Password123!",
          full_name: "Operador Bodega",
          role: "warehouse",
        })
      ).rejects.toThrow("No se pudo conectar con el servicio de creación de usuarios.");
    });

    it("traduce AbortError por timeout a un mensaje amigable en español", async () => {
      (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
        data: { session: { access_token: "jwt-admin-token" } },
      });

      const abortErr = new Error("The operation was aborted");
      abortErr.name = "AbortError";
      globalThis.fetch = jest.fn().mockRejectedValueOnce(abortErr) as any;

      await expect(
        userService.createUser({
          email: "bodega@motosteel.com",
          password: "Password123!",
          full_name: "Operador Bodega",
          role: "warehouse",
        })
      ).rejects.toThrow("La solicitud tardó demasiado.");
    });

    it("actualiza rol y desactiva usuario mediante sus RPCs seguras", async () => {
      (supabase.rpc as jest.Mock)
        .mockResolvedValueOnce({ data: true, error: null })
        .mockResolvedValueOnce({ data: true, error: null });

      expect(await userService.updateUserRole("u-2", "supervisor")).toBe(true);
      expect(await userService.deactivateUser("u-2")).toBe(true);

      expect(supabase.rpc).toHaveBeenNthCalledWith(1, "update_user_role", {
        p_user_id: "u-2",
        p_new_role: "supervisor",
      });
      expect(supabase.rpc).toHaveBeenNthCalledWith(2, "deactivate_user", {
        p_user_id: "u-2",
      });
    });

    it("pagina audit_logs usando range cuando se indica limit y offset", async () => {
      const rangeMock = jest.fn().mockResolvedValueOnce({ data: [], error: null });
      const orderMock = jest.fn().mockReturnValueOnce({ range: rangeMock });
      const selectMock = jest.fn().mockReturnValueOnce({ order: orderMock });
      (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

      await userService.getAuditLogs({ limit: 30, offset: 30 });

      expect(supabase.from).toHaveBeenCalledWith("audit_logs");
      expect(rangeMock).toHaveBeenCalledWith(30, 59);
    });

    it("aplica un límite explícito de 100 por defecto al consultar getUserMovements", async () => {
      const limitMock = jest.fn().mockResolvedValueOnce({ data: [], error: null });
      const orderMock = jest.fn().mockReturnValueOnce({ limit: limitMock });
      const eqMock = jest.fn().mockReturnValueOnce({ order: orderMock });
      const selectMock = jest.fn().mockReturnValueOnce({ eq: eqMock });
      (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });

      await userService.getUserMovements("u-123");

      expect(supabase.from).toHaveBeenCalledWith("inventory_movements");
      expect(eqMock).toHaveBeenCalledWith("user_id", "u-123");
      expect(limitMock).toHaveBeenCalledWith(100);
    });
  });
});
