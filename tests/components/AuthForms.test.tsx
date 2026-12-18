jest.mock("@/lib/supabase", () => ({
  supabase: {
    auth: {
      signUp: jest.fn(),
      setSession: jest.fn(),
      exchangeCodeForSession: jest.fn(),
    },
    from: jest.fn(),
  },
}));

jest.mock("@/features/auth/services/authService", () => ({
  authService: {
    resetPasswordForEmail: jest.fn(),
    updatePassword: jest.fn(),
  },
}));

jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(() => ({
    session: null,
    role: null,
    clearPasswordRecovery: jest.fn(),
  })),
}));

jest.mock("expo-linking", () => ({
  useURL: jest.fn(() => null),
  createURL: jest.fn((p: string) => `motosteel://${p}`),
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { authService } from "@/features/auth/services/authService";
import { useAuth } from "@/features/auth/context/AuthContext";
import RegisterScreen from "@app/(auth)/register";
import ForgotPasswordScreen from "@app/(auth)/forgot-password";
import ResetPasswordScreen from "@app/(auth)/reset-password";

describe("Formularios de Registro y Recuperación de Contraseña", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("RegisterScreen", () => {
    it("bloquea el auto-registro público, no invoca signUp y redirige al login", async () => {
      const { getByText } = await render(<RegisterScreen />);

      expect(getByText("Registro Público Deshabilitado")).toBeTruthy();
      expect(supabase.auth.signUp).not.toHaveBeenCalled();

      await fireEvent.press(getByText("Volver al Inicio de Sesión"));
      expect(router.replace).toHaveBeenCalledWith("/(auth)/login");
    });
  });

  describe("ForgotPasswordScreen", () => {
    it("valida correo vacío antes de enviar enlace de recuperación", async () => {
      const { getByText } = await render(<ForgotPasswordScreen />);

      await fireEvent.press(getByText("Enviar Enlace de Recuperación"));
      expect(getByText("Por favor ingrese su correo electrónico.")).toBeTruthy();
      expect(authService.resetPasswordForEmail).not.toHaveBeenCalled();
    });

    it("envía correo de recuperación, muestra confirmación y vuelve al login", async () => {
      (authService.resetPasswordForEmail as jest.Mock).mockResolvedValueOnce({});

      const { getByPlaceholderText, getByText } = await render(
        <ForgotPasswordScreen />
      );

      await fireEvent.changeText(
        getByPlaceholderText("empleado@motosteel.com"),
        "soporte@motosteel.com"
      );
      await fireEvent.press(getByText("Enviar Enlace de Recuperación"));

      await waitFor(() => {
        expect(authService.resetPasswordForEmail).toHaveBeenCalledWith(
          "soporte@motosteel.com"
        );
        expect(getByText("Instrucciones Enviadas")).toBeTruthy();
      });

      await fireEvent.press(getByText("Ir al Inicio de Sesión"));
      expect(router.replace).toHaveBeenCalledWith("/(auth)/login");
    });

    it("muestra mensaje de error si falla la solicitud de recuperación", async () => {
      (authService.resetPasswordForEmail as jest.Mock).mockRejectedValueOnce(
        new Error("Rate limit exceeded")
      );

      const { getByPlaceholderText, getByText } = await render(
        <ForgotPasswordScreen />
      );

      await fireEvent.changeText(
        getByPlaceholderText("empleado@motosteel.com"),
        "soporte@motosteel.com"
      );
      await fireEvent.press(getByText("Enviar Enlace de Recuperación"));

      await waitFor(() => {
        expect(
          getByText(
            "Demasiados intentos. Por favor espere un momento e intente de nuevo."
          )
        ).toBeTruthy();
      });
    });
  });

  describe("ResetPasswordScreen", () => {
    it("muestra aviso de enlace inválido o expirado si no hay sesión de recuperación", async () => {
      (useAuth as jest.Mock).mockReturnValue({
        session: null,
        role: null,
        clearPasswordRecovery: jest.fn(),
      });

      const { getByText } = await render(<ResetPasswordScreen />);

      await waitFor(() => {
        expect(getByText("Enlace Inválido o Expirado")).toBeTruthy();
      });

      await fireEvent.press(getByText("Solicitar Nuevo Enlace"));
      expect(router.replace).toHaveBeenCalledWith("/(auth)/forgot-password");
    });

    it("valida coincidencia y actualiza la contraseña cuando existe sesión de recuperación", async () => {
      const clearMock = jest.fn();
      (useAuth as jest.Mock).mockReturnValue({
        session: { access_token: "recovery-jwt", user: { id: "u-1" } },
        role: "admin",
        clearPasswordRecovery: clearMock,
      });
      (authService.updatePassword as jest.Mock).mockResolvedValueOnce({});

      const { getByPlaceholderText, getByText } = await render(
        <ResetPasswordScreen />
      );

      await fireEvent.changeText(
        getByPlaceholderText("Mínimo 6 caracteres"),
        "Nueva123"
      );
      await fireEvent.changeText(
        getByPlaceholderText("Repite la nueva contraseña"),
        "Otra999"
      );
      await fireEvent.press(getByText("Guardar Nueva Contraseña"));
      expect(getByText("Las contraseñas no coinciden.")).toBeTruthy();

      await fireEvent.changeText(
        getByPlaceholderText("Repite la nueva contraseña"),
        "Nueva123"
      );
      await fireEvent.press(getByText("Guardar Nueva Contraseña"));

      await waitFor(() => {
        expect(authService.updatePassword).toHaveBeenCalledWith("Nueva123");
        expect(clearMock).toHaveBeenCalled();
        expect(getByText("Contraseña Actualizada")).toBeTruthy();
      });
    });
  });
});
