jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import LoginScreen from "@app/(auth)/login";

describe("LoginScreen (Formulario de autenticación)", () => {
  const mockSignIn = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useAuth as jest.Mock).mockReturnValue({
      signIn: mockSignIn,
    });
  });

  it("muestra error de validación si se intenta ingresar con campos vacíos", async () => {
    const { getByText } = await render(<LoginScreen />);

    await fireEvent.press(getByText("Ingresar al Sistema"));

    expect(
      getByText("Por favor ingrese su correo electrónico y contraseña.")
    ).toBeTruthy();
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it("invoca signIn con las credenciales ingresadas en caso exitoso", async () => {
    mockSignIn.mockResolvedValueOnce(undefined);
    const { getByPlaceholderText, getByText } = await render(<LoginScreen />);

    await fireEvent.changeText(
      getByPlaceholderText("empleado@motosteel.com"),
      "admin@motosteel.com"
    );
    await fireEvent.changeText(getByPlaceholderText("••••••••"), "Secreta123");
    await fireEvent.press(getByText("Ingresar al Sistema"));

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith("admin@motosteel.com", "Secreta123");
    });
  });

  it("muestra mensaje de error cuando signIn rechaza las credenciales", async () => {
    mockSignIn.mockRejectedValueOnce(new Error("Invalid login credentials"));
    const { getByPlaceholderText, getByText } = await render(<LoginScreen />);

    await fireEvent.changeText(
      getByPlaceholderText("empleado@motosteel.com"),
      "admin@motosteel.com"
    );
    await fireEvent.changeText(getByPlaceholderText("••••••••"), "incorrecta");
    await fireEvent.press(getByText("Ingresar al Sistema"));

    await waitFor(() => {
      expect(getByText("Invalid login credentials")).toBeTruthy();
    });
  });

  it("navega a recuperación de contraseña y registro al presionar los enlaces", async () => {
    const { getByText } = await render(<LoginScreen />);

    await fireEvent.press(getByText("¿Olvidó su contraseña? Recupérela aquí"));
    expect(router.push).toHaveBeenCalledWith("/(auth)/forgot-password");

    await fireEvent.press(getByText("¿No tienes cuenta? Regístrate aquí"));
    expect(router.push).toHaveBeenCalledWith("/(auth)/register");
  });
});
