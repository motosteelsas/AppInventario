jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

import React from "react";
import { render, fireEvent } from "@testing-library/react-native";
import { router, useSegments } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { WebHeader } from "@/components/WebHeader";

describe("WebHeader (Navegación fija y visibilidad RBAC)", () => {
  const mockSignOut = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (useSegments as jest.Mock).mockReturnValue(["(admin)"]);
  });

  it("no se renderiza si no hay sesión activa o en pantallas de autenticación", async () => {
    (useAuth as jest.Mock).mockReturnValue({
      session: null,
      profile: null,
      role: null,
      signOut: mockSignOut,
    });

    const { queryByText } = await render(<WebHeader />);
    expect(queryByText("MOTO STEEL")).toBeNull();
  });

  it("muestra todos los módulos (incluidos Reportes y Personal) para el rol Administrador", async () => {
    (useAuth as jest.Mock).mockReturnValue({
      session: { access_token: "tok" },
      profile: { full_name: "Ana Admin", email: "admin@motosteel.com" },
      role: "admin",
      signOut: mockSignOut,
    });

    const { getByText } = await render(<WebHeader />);

    expect(getByText("MOTO STEEL")).toBeTruthy();
    expect(getByText("Inicio")).toBeTruthy();
    expect(getByText("Productos")).toBeTruthy();
    expect(getByText("Movimientos")).toBeTruthy();
    expect(getByText("Stock")).toBeTruthy();
    expect(getByText("Devoluciones")).toBeTruthy();
    expect(getByText("Reportes")).toBeTruthy();
    expect(getByText("Personal")).toBeTruthy();
    expect(getByText("Ana Admin")).toBeTruthy();
    expect(getByText("Administrador")).toBeTruthy();

    await fireEvent.press(getByText("Productos"));
    expect(router.push).toHaveBeenCalledWith("/products");

    await fireEvent.press(getByText("Reportes"));
    expect(router.push).toHaveBeenCalledWith("/reports");
  });

  it("muestra únicamente Productos, Movimientos, Stock y Devoluciones para el rol Bodega (warehouse)", async () => {
    (useSegments as jest.Mock).mockReturnValue(["products"]);
    (useAuth as jest.Mock).mockReturnValue({
      session: { access_token: "tok" },
      profile: { full_name: "Luis Bodega", email: "bodega@motosteel.com" },
      role: "warehouse",
      signOut: mockSignOut,
    });

    const { getByText, queryByText } = await render(<WebHeader />);

    expect(queryByText("Inicio")).toBeNull();
    expect(getByText("Productos")).toBeTruthy();
    expect(getByText("Movimientos")).toBeTruthy();
    expect(getByText("Stock")).toBeTruthy();
    expect(getByText("Devoluciones")).toBeTruthy();
    expect(getByText("Bodega")).toBeTruthy();
    expect(queryByText("Reportes")).toBeNull();
    expect(queryByText("Personal")).toBeNull();
  });
});
