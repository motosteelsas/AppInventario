jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
      onAuthStateChange: jest.fn(),
      signInWithPassword: jest.fn(),
      signOut: jest.fn(),
      resetPasswordForEmail: jest.fn(),
    },
    from: jest.fn(),
  },
}));

jest.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: any) => children,
}));

jest.mock("@/components/OfflineBanner", () => ({
  OfflineBanner: () => null,
}));

jest.mock("@/components/WebHeader", () => ({
  WebHeader: () => null,
}));

jest.mock("@/lib/storage", () => ({
  LargeSecureStore: {
    getItem: jest.fn().mockResolvedValue(null),
    setItem: jest.fn().mockResolvedValue(undefined),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));

import React from "react";
import { Text, View } from "react-native";
import { render, waitFor, act } from "@testing-library/react-native";
import { router, useSegments } from "expo-router";
import { supabase } from "@/lib/supabase";
import { LargeSecureStore } from "@/lib/storage";
import {
  AuthProvider,
  AUTH_BOOTSTRAP_TIMEOUT_MS,
  useAuth,
} from "@/features/auth/context/AuthContext";
import RootLayout from "@app/_layout";

function AuthConsumerSpy({ onState }: { onState: (ctx: ReturnType<typeof useAuth>) => void }) {
  const ctx = useAuth();
  React.useEffect(() => {
    onState(ctx);
  });
  return (
    <View>
      <Text>{ctx.isLoading ? "LOADING" : `ROLE:${ctx.role ?? "NONE"}`}</Text>
    </View>
  );
}

describe("Integración Etapa 5: AuthContext + NavigationGate RBAC", () => {
  const unsubscribeMock = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSegments as jest.Mock).mockReturnValue(["(admin)"]);
    (supabase.auth.onAuthStateChange as jest.Mock).mockReturnValue({
      data: { subscription: { unsubscribe: unsubscribeMock } },
    });
  });

  const mockProfileFetch = (profile: any) => {
    const singleMock = jest.fn().mockResolvedValueOnce({ data: profile, error: null });
    const eqMock = jest.fn().mockReturnValueOnce({ single: singleMock });
    const selectMock = jest.fn().mockReturnValueOnce({ eq: eqMock });
    (supabase.from as jest.Mock).mockReturnValueOnce({ select: selectMock });
  };

  it("redirige a /(auth)/login cuando no hay sesión activa", async () => {
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: null },
    });

    await render(<RootLayout />);

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith("/(auth)/login");
    });
  });

  it("expulsa hacia /(auth)/login si la cuenta de perfil está desactivada (is_active=false)", async () => {
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: { access_token: "jwt", user: { id: "u-inactive" } } },
    });
    mockProfileFetch({
      id: "u-inactive",
      email: "inactivo@motosteel.com",
      full_name: "Usuario Bloqueado",
      role: "warehouse",
      is_active: false,
      created_at: "2026-12-05T15:00:00Z",
    });

    await render(<RootLayout />);

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith("/(auth)/login");
    });
  });

  it("impide que un usuario warehouse acceda al grupo (admin) y lo redirige a /(warehouse)", async () => {
    (useSegments as jest.Mock).mockReturnValue(["(admin)"]);
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: { access_token: "jwt-wh", user: { id: "u-wh" } } },
    });
    mockProfileFetch({
      id: "u-wh",
      email: "bodega@motosteel.com",
      full_name: "Operador Bodega",
      role: "warehouse",
      is_active: true,
      created_at: "2026-12-05T15:00:00Z",
    });

    await render(<RootLayout />);

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith("/(warehouse)");
    });
  });

  it("impide que un usuario supervisor acceda al grupo (admin) y lo redirige a /(supervisor)", async () => {
    (useSegments as jest.Mock).mockReturnValue(["(admin)"]);
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: { access_token: "jwt-sup", user: { id: "u-sup" } } },
    });
    mockProfileFetch({
      id: "u-sup",
      email: "sup@motosteel.com",
      full_name: "Supervisor",
      role: "supervisor",
      is_active: true,
      created_at: "2026-12-05T15:00:00Z",
    });

    await render(<RootLayout />);

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith("/(supervisor)");
    });
  });

  it("redirige al dashboard correspondiente tras iniciar sesión desde (auth)", async () => {
    (useSegments as jest.Mock).mockReturnValue(["(auth)", "login"]);
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: { access_token: "jwt-admin", user: { id: "u-adm" } } },
    });
    mockProfileFetch({
      id: "u-adm",
      email: "admin@motosteel.com",
      full_name: "Admin",
      role: "admin",
      is_active: true,
      created_at: "2026-12-05T15:00:00Z",
    });

    await render(<RootLayout />);

    await waitFor(() => {
      expect(router.replace).toHaveBeenCalledWith("/(admin)");
    });
  });

  it("cierra sesión automáticamente si signIn detecta un usuario inactivo en profiles", async () => {
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: null },
    });

    let latestCtx!: ReturnType<typeof useAuth>;
    await render(
      <AuthProvider>
        <AuthConsumerSpy
          onState={(c) => {
            latestCtx = c;
          }}
        />
      </AuthProvider>
    );

    await waitFor(() => expect(latestCtx.isLoading).toBe(false));

    (supabase.auth.signInWithPassword as jest.Mock).mockResolvedValueOnce({
      data: { user: { id: "u-off" } },
      error: null,
    });
    mockProfileFetch({
      id: "u-off",
      email: "off@motosteel.com",
      full_name: "Desactivado",
      role: "warehouse",
      is_active: false,
      created_at: "2026-12-05T15:00:00Z",
    });
    (supabase.auth.signOut as jest.Mock).mockResolvedValueOnce({ error: null });

    await expect(latestCtx.signIn("off@motosteel.com", "123456")).rejects.toThrow(
      "Esta cuenta de usuario ha sido desactivada"
    );
    expect(supabase.auth.signOut).toHaveBeenCalledTimes(1);
  });

  it("limpia sesión y perfil al ejecutar signOut", async () => {
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: { access_token: "jwt", user: { id: "u-1" } } },
    });
    mockProfileFetch({
      id: "u-1",
      email: "admin@motosteel.com",
      full_name: "Admin",
      role: "admin",
      is_active: true,
      created_at: "2026-12-05T15:00:00Z",
    });
    (supabase.auth.signOut as jest.Mock).mockResolvedValueOnce({ error: null });

    let latestCtx!: ReturnType<typeof useAuth>;
    await render(
      <AuthProvider>
        <AuthConsumerSpy
          onState={(c) => {
            latestCtx = c;
          }}
        />
      </AuthProvider>
    );

    await waitFor(() => expect(latestCtx.role).toBe("admin"));

    await act(async () => {
      await latestCtx.signOut();
    });

    expect(latestCtx.session).toBeNull();
    expect(latestCtx.profile).toBeNull();
    expect(latestCtx.role).toBeNull();
  });

  it("desbloquea isLoading si getSession falla en vez de quedar colgado en cargando", async () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    (supabase.auth.getSession as jest.Mock).mockRejectedValueOnce(
      new Error("Network error")
    );

    let latestCtx!: ReturnType<typeof useAuth>;
    await render(
      <AuthProvider>
        <AuthConsumerSpy
          onState={(c) => {
            latestCtx = c;
          }}
        />
      </AuthProvider>
    );

    await waitFor(() => expect(latestCtx.isLoading).toBe(false));
    expect(latestCtx.session).toBeNull();
    consoleSpy.mockRestore();
  });

  it("hidrata inmediatamente desde perfil cacheado y evita peticiones duplicadas simultáneas", async () => {
    (LargeSecureStore.getItem as jest.Mock).mockResolvedValueOnce(
      JSON.stringify({
        userId: "u-cached",
        profile: {
          id: "u-cached",
          email: "cached@motosteel.com",
          full_name: "Admin Cache",
          role: "admin",
          is_active: true,
          created_at: "2026-12-05T15:00:00Z",
        },
      })
    );
    (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
      data: { session: { access_token: "jwt-cache", user: { id: "u-cached" } } },
    });

    // Revalidación en segundo plano que confirma el perfil activo
    mockProfileFetch({
      id: "u-cached",
      email: "cached@motosteel.com",
      full_name: "Admin Cache",
      role: "admin",
      is_active: true,
      created_at: "2026-12-05T15:00:00Z",
    });

    let latestCtx!: ReturnType<typeof useAuth>;
    await render(
      <AuthProvider>
        <AuthConsumerSpy
          onState={(c) => {
            latestCtx = c;
          }}
        />
      </AuthProvider>
    );

    await waitFor(() => {
      expect(latestCtx.isLoading).toBe(false);
      expect(latestCtx.role).toBe("admin");
    });
    expect(supabase.from).toHaveBeenCalledTimes(1);
    expect(AUTH_BOOTSTRAP_TIMEOUT_MS).toBeGreaterThan(0);
  });
});
