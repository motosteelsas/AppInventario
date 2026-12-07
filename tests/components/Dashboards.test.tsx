jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

jest.mock("@/features/reports/services/reportService", () => ({
  reportService: {
    getInventorySummary: jest.fn(),
  },
}));

import React from "react";
import { render, fireEvent, waitFor } from "@testing-library/react-native";
import { router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { reportService } from "@/features/reports/services/reportService";
import AdminDashboardScreen from "@app/(admin)/index";
import SupervisorDashboardScreen from "@app/(supervisor)/index";
import WarehouseDashboardScreen from "@app/(warehouse)/index";

describe("Dashboards por Rol (Admin, Supervisor y Bodega)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("AdminDashboardScreen", () => {
    beforeEach(() => {
      (useAuth as jest.Mock).mockReturnValue({
        profile: { full_name: "Carlos Admin", email: "admin@motosteel.com" },
        signOut: jest.fn(),
      });
    });

    it("muestra estado de carga y luego renderiza KPIs en tiempo real y navega entre módulos", async () => {
      let resolveSummary: (val: any) => void;
      (reportService.getInventorySummary as jest.Mock).mockReturnValueOnce(
        new Promise((res) => {
          resolveSummary = res;
        })
      );

      const { getByText, queryByText } = await render(<AdminDashboardScreen />);

      expect(
        getByText("Calculando existencias y valorización ponderada...")
      ).toBeTruthy();

      resolveSummary!({
        total_products: 14,
        total_units: 120,
        total_value: 5400000,
        recent_receipts_count: 8,
        recent_issues_count: 3,
      });

      await waitFor(() => {
        expect(
          queryByText("Calculando existencias y valorización ponderada...")
        ).toBeNull();
        expect(getByText("14")).toBeTruthy();
        expect(getByText("120")).toBeTruthy();
        expect(getByText("8")).toBeTruthy();
        expect(getByText("3")).toBeTruthy();
      });

      await fireEvent.press(getByText("Catálogo de Productos"));
      expect(router.push).toHaveBeenCalledWith("/products");

      await fireEvent.press(getByText("Movimientos de Inventario"));
      expect(router.push).toHaveBeenCalledWith("/movements");

      await fireEvent.press(getByText("Informes y Reportes PDF"));
      expect(router.push).toHaveBeenCalledWith("/reports");

      await fireEvent.press(getByText("Gestión de Usuarios y Roles"));
      expect(router.push).toHaveBeenCalledWith("/users");

      await fireEvent.press(getByText("Operaciones Directas de Bodega"));
      expect(router.push).toHaveBeenCalledWith("/inventory/movement-new?type=receipt");
    });

    it("finaliza carga con valores en cero si falla la consulta de KPIs", async () => {
      const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
      (reportService.getInventorySummary as jest.Mock).mockRejectedValueOnce(
        new Error("RPC error")
      );

      const { getByText, queryByText } = await render(<AdminDashboardScreen />);

      await waitFor(() => {
        expect(
          queryByText("Calculando existencias y valorización ponderada...")
        ).toBeNull();
        expect(getByText("Indicadores Clave del Inventario")).toBeTruthy();
      });

      consoleSpy.mockRestore();
    });
  });

  describe("SupervisorDashboardScreen", () => {
    beforeEach(() => {
      (useAuth as jest.Mock).mockReturnValue({
        profile: { full_name: "Sofía Supervisor", email: "sup@motosteel.com" },
        signOut: jest.fn(),
      });
    });

    it("renderiza KPIs de supervisión y navega a sus accesos autorizados", async () => {
      (reportService.getInventorySummary as jest.Mock).mockResolvedValueOnce({
        total_products: 9,
        total_units: 45,
        total_value: 2100000,
        recent_receipts_count: 5,
        recent_issues_count: 2,
      });

      const { getByText } = await render(<SupervisorDashboardScreen />);

      await waitFor(() => {
        expect(getByText("Supervisión General de Inventario")).toBeTruthy();
        expect(getByText("9")).toBeTruthy();
        expect(getByText("45")).toBeTruthy();
      });

      await fireEvent.press(getByText("Catálogo y Existencias"));
      expect(router.push).toHaveBeenCalledWith("/products");

      await fireEvent.press(getByText("Auditoría de Movimientos"));
      expect(router.push).toHaveBeenCalledWith("/movements");

      await fireEvent.press(getByText("Reportes Ejecutivos PDF"));
      expect(router.push).toHaveBeenCalledWith("/reports");

      await fireEvent.press(getByText("Personal de Bodega"));
      expect(router.push).toHaveBeenCalledWith("/users");
    });
  });

  describe("WarehouseDashboardScreen", () => {
    beforeEach(() => {
      (useAuth as jest.Mock).mockReturnValue({
        profile: { full_name: "Luis Bodega", email: "bodega@motosteel.com" },
        signOut: jest.fn(),
      });
    });

    it("muestra las 4 operaciones de bodega y navega con el tipo de movimiento correcto", async () => {
      const { getByText } = await render(<WarehouseDashboardScreen />);

      expect(getByText("Operaciones de Inventario")).toBeTruthy();

      await fireEvent.press(getByText("Registrar Entrada"));
      expect(router.push).toHaveBeenCalledWith("/inventory/movement-new?type=receipt");

      await fireEvent.press(getByText("Registrar Salida"));
      expect(router.push).toHaveBeenCalledWith("/inventory/movement-new?type=issue");

      await fireEvent.press(getByText("Ajuste de Stock"));
      expect(router.push).toHaveBeenCalledWith("/inventory/movement-new?type=adjustment_in");

      await fireEvent.press(getByText("Catálogo y Stock"));
      expect(router.push).toHaveBeenCalledWith("/products");
    });
  });
});
