jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/users/services/userService", () => ({
  userService: {
    getUsers: jest.fn(),
    createUser: jest.fn(),
    getUserById: jest.fn(),
    getUserMovements: jest.fn(),
    updateUserRole: jest.fn(),
    deactivateUser: jest.fn(),
    reactivateUser: jest.fn(),
    getAuditLogs: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { userService } from "@/features/users/services/userService";
import UsersListScreen from "@app/users/index";
import NewUserScreen from "@app/users/new";
import UserDetailScreen from "@app/users/[id]";
import AuditLogsScreen from "@app/users/audit-logs";

describe("Módulo de Usuarios y Auditoría (RBAC completo)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "u-target" });
  });

  describe("UsersListScreen", () => {
    it("deniega acceso al rol warehouse", async () => {
      (useAuth as jest.Mock).mockReturnValue({
        role: "warehouse",
        user: { id: "u-wh" },
      });

      const { getByText } = await render(<UsersListScreen />);
      expect(getByText("Acceso Denegado")).toBeTruthy();
      expect(userService.getUsers).not.toHaveBeenCalled();
    });

    it("lista usuarios con sus badges de rol y navega a nuevo usuario y auditoría", async () => {
      (useAuth as jest.Mock).mockReturnValue({
        role: "admin",
        user: { id: "u-admin" },
      });
      (userService.getUsers as jest.Mock).mockResolvedValueOnce([
        {
          id: "u-admin",
          full_name: "Carlos Admin",
          email: "admin@motosteel.com",
          role: "admin",
          is_active: true,
        },
        {
          id: "u-wh",
          full_name: "Luis Bodega",
          email: "bodega@motosteel.com",
          role: "warehouse",
          is_active: true,
        },
      ]);

      const { getByText } = await render(<UsersListScreen />);

      await waitFor(() => {
        expect(getByText("Carlos Admin")).toBeTruthy();
        expect(getByText("Tú")).toBeTruthy();
        expect(getByText("Luis Bodega")).toBeTruthy();
        expect(getByText("Bodega")).toBeTruthy();
      });

      await fireEvent.press(getByText("Nuevo Usuario"));
      expect(router.push).toHaveBeenCalledWith("/users/new");

      await fireEvent.press(getByText("Auditoría"));
      expect(router.push).toHaveBeenCalledWith("/users/audit-logs");
    });

    it("muestra lista y Auditoría en solo lectura para Supervisor (sin Nuevo Usuario)", async () => {
      (useAuth as jest.Mock).mockReturnValue({
        role: "supervisor",
        user: { id: "u-sup" },
      });
      (userService.getUsers as jest.Mock).mockResolvedValueOnce([]);

      const { getByText, queryByText } = await render(<UsersListScreen />);

      await waitFor(() => {
        expect(getByText("Auditoría")).toBeTruthy();
      });
      expect(queryByText("Nuevo Usuario")).toBeNull();
    });
  });

  describe("NewUserScreen", () => {
    it("deniega el acceso cuando el creador es Supervisor", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "supervisor" });

      const { getByText } = await render(<NewUserScreen />);

      expect(getByText("Acceso Denegado")).toBeTruthy();
      expect(
        getByText("Solo el Administrador tiene autorización para crear usuarios del sistema.")
      ).toBeTruthy();
    });

    it("valida campos obligatorios, longitud de contraseña y crea usuario como Admin", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
      (userService.createUser as jest.Mock).mockResolvedValueOnce({ id: "u-new" });

      const { getByPlaceholderText, getByText } = await render(<NewUserScreen />);

      // Validación vacío
      await fireEvent.press(getByText("Crear Usuario"));
      expect(
        getByText("Por favor complete todos los campos obligatorios.")
      ).toBeTruthy();

      // Validación contraseña corta
      await fireEvent.changeText(
        getByPlaceholderText("Ej: Carlos Ramírez"),
        "Mario Gómez"
      );
      await fireEvent.changeText(
        getByPlaceholderText("carlos@motosteel.com"),
        "mario@motosteel.com"
      );
      await fireEvent.changeText(
        getByPlaceholderText("Mínimo 6 caracteres"),
        "123"
      );
      await fireEvent.press(getByText("Crear Usuario"));
      expect(
        getByText("La contraseña debe tener al menos 6 caracteres.")
      ).toBeTruthy();

      // Creación exitosa
      await fireEvent.changeText(
        getByPlaceholderText("Mínimo 6 caracteres"),
        "ClaveSegura123"
      );
      await fireEvent.press(getByText("Supervisor"));
      await fireEvent.press(getByText("Crear Usuario"));

      await waitFor(() => {
        expect(userService.createUser).toHaveBeenCalledWith({
          full_name: "Mario Gómez",
          email: "mario@motosteel.com",
          password: "ClaveSegura123",
          role: "supervisor",
        });
        expect(router.back).toHaveBeenCalled();
      });
    });
  });

  describe("UserDetailScreen", () => {
    it("impide al usuario modificarse su propio rol o desactivarse a sí mismo", async () => {
      (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "u-self" });
      (useAuth as jest.Mock).mockReturnValue({
        role: "admin",
        user: { id: "u-self" },
      });
      (userService.getUserById as jest.Mock).mockResolvedValueOnce({
        id: "u-self",
        full_name: "Yo Admin",
        email: "yo@motosteel.com",
        role: "admin",
        is_active: true,
        created_at: "2026-12-05T15:00:00.000Z",
      });
      (userService.getUserMovements as jest.Mock).mockResolvedValueOnce([]);

      const { getByText, queryByText } = await render(<UserDetailScreen />);

      await waitFor(() => {
        expect(getByText("Yo Admin")).toBeTruthy();
      });
      expect(queryByText("Asignar Rol")).toBeNull();
      expect(queryByText("Desactivar Cuenta de Usuario")).toBeNull();
    });

    it("impide a un supervisor editar roles o desactivar cuentas de cualquier usuario", async () => {
      (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "u-wh" });
      (useAuth as jest.Mock).mockReturnValue({
        role: "supervisor",
        user: { id: "u-sup" },
      });
      (userService.getUserById as jest.Mock).mockResolvedValueOnce({
        id: "u-wh",
        full_name: "Operador Bodega",
        email: "op@motosteel.com",
        role: "warehouse",
        is_active: true,
        created_at: "2026-12-05T15:00:00.000Z",
      });
      (userService.getUserMovements as jest.Mock).mockResolvedValueOnce([]);

      const { getByText, queryByText } = await render(<UserDetailScreen />);

      await waitFor(() => {
        expect(getByText("Operador Bodega")).toBeTruthy();
      });
      expect(queryByText("Asignar Rol")).toBeNull();
      expect(queryByText("Desactivar Cuenta de Usuario")).toBeNull();
    });

    it("permite a Admin cambiar rol y desactivar cuenta con confirmación", async () => {
      (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "u-target" });
      (useAuth as jest.Mock).mockReturnValue({
        role: "admin",
        user: { id: "u-admin" },
      });
      (userService.getUserById as jest.Mock).mockResolvedValue({
        id: "u-target",
        full_name: "Pedro Bodega",
        email: "pedro@motosteel.com",
        role: "warehouse",
        is_active: true,
        created_at: "2026-12-05T15:39:00.000Z",
      });
      (userService.getUserMovements as jest.Mock).mockResolvedValue([
        {
          id: "mov-7",
          movement_number: 7,
          movement_type: "receipt",
          created_at: "2026-12-05T15:39:00.000Z",
        },
      ]);
      (userService.updateUserRole as jest.Mock).mockResolvedValueOnce(true);
      (userService.deactivateUser as jest.Mock).mockResolvedValueOnce(true);

      const { getByText } = await render(<UserDetailScreen />);

      await waitFor(() => {
        expect(getByText("Pedro Bodega")).toBeTruthy();
        expect(getByText("#7 • Entrada")).toBeTruthy();
      });

      await fireEvent.press(getByText("Supervisor"));
      await waitFor(() => expect(getByText("Confirmar Cambio de Rol")).toBeTruthy());
      await fireEvent.press(getByText("Confirmar"));

      await waitFor(() => {
        expect(userService.updateUserRole).toHaveBeenCalledWith(
          "u-target",
          "supervisor"
        );
      });

      await fireEvent.press(getByText("Desactivar Cuenta de Usuario"));
      await waitFor(() =>
        expect(getByText("Confirmar Desactivación de Cuenta")).toBeTruthy()
      );
      await fireEvent.press(getByText("Desactivar"));

      await waitFor(() => {
        expect(userService.deactivateUser).toHaveBeenCalledWith("u-target");
      });
    });

    it("permite a Admin reactivar un usuario inactivo con confirmación", async () => {
      (useLocalSearchParams as jest.Mock).mockReturnValue({ id: "u-inactive" });
      (useAuth as jest.Mock).mockReturnValue({
        role: "admin",
        user: { id: "u-admin" },
      });
      (userService.getUserById as jest.Mock).mockResolvedValue({
        id: "u-inactive",
        full_name: "Marta Inactiva",
        email: "marta@motosteel.com",
        role: "warehouse",
        is_active: false,
        created_at: "2026-12-05T15:39:00.000Z",
      });
      (userService.getUserMovements as jest.Mock).mockResolvedValue([]);
      (userService.reactivateUser as jest.Mock).mockResolvedValueOnce(true);

      const { getByText } = await render(<UserDetailScreen />);

      await waitFor(() => {
        expect(getByText("Marta Inactiva")).toBeTruthy();
        expect(getByText("Reactivar Cuenta de Usuario")).toBeTruthy();
      });

      await fireEvent.press(getByText("Reactivar Cuenta de Usuario"));
      await waitFor(() =>
        expect(getByText("Confirmar Reactivación de Cuenta")).toBeTruthy()
      );
      await fireEvent.press(getByText("Reactivar"));

      await waitFor(() => {
        expect(userService.reactivateUser).toHaveBeenCalledWith("u-inactive");
      });
    });
  });

  describe("AuditLogsScreen", () => {
    it("deniega acceso al rol warehouse", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "warehouse" });
      const { getByText } = await render(<AuditLogsScreen />);
      expect(getByText("Acceso Denegado")).toBeTruthy();
      expect(userService.getAuditLogs).not.toHaveBeenCalled();
    });

    it("muestra logs de auditoría con fecha Colombia y estado vacío", async () => {
      (useAuth as jest.Mock).mockReturnValue({ role: "admin" });
      (userService.getAuditLogs as jest.Mock).mockResolvedValueOnce([
        {
          id: "log-1",
          user_id: "u-1",
          user_name: "Carlos Admin",
          action: "CREATE_PRODUCT",
          entity_type: "products",
          entity_id: "12345678-aaaa-bbbb-cccc",
          old_values: null,
          new_values: { name: "Bomba 3D" },
          created_at: "2026-12-05T15:39:42.000Z",
        },
      ]);

      const { getByText } = await render(<AuditLogsScreen />);

      await waitFor(() => {
        expect(getByText("CREATE_PRODUCT")).toBeTruthy();
        expect(getByText("Carlos Admin")).toBeTruthy();
        expect(getByText("05/12/2026 10:39:42")).toBeTruthy();
      });

      // Estado vacío
      (userService.getAuditLogs as jest.Mock).mockResolvedValueOnce([]);
      const emptyView = await render(<AuditLogsScreen />);
      await waitFor(() => {
        expect(emptyView.getByText("No hay registros de auditoría")).toBeTruthy();
      });
    });
  });
});
