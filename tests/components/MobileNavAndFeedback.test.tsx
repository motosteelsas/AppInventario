jest.mock("@/features/auth/context/AuthContext", () => ({
  useAuth: jest.fn(),
}));

import React from "react";
import { Text, TouchableOpacity } from "react-native";
import { render, fireEvent, act } from "@testing-library/react-native";
import { router, useSegments } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { MobileNavBar } from "@/components/MobileNavBar";
import { FeedbackProvider, useFeedback } from "@/context/FeedbackContext";
import { CatalogPicker } from "@/components/CatalogPicker";

function ToastTrigger() {
  const { showToast } = useFeedback();
  return (
    <TouchableOpacity onPress={() => showToast("Guardado con éxito", "success")}>
      <Text>Disparar Toast</Text>
    </TouchableOpacity>
  );
}

describe("Mejoras UX/UI (MobileNavBar, FeedbackProvider y CatalogPicker)", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useSegments as jest.Mock).mockReturnValue(["(admin)"]);
  });

  describe("MobileNavBar", () => {
    it("no se renderiza sin sesión activa", async () => {
      (useAuth as jest.Mock).mockReturnValue({
        session: null,
        profile: null,
        role: null,
      });
      const { queryByTestId } = await render(<MobileNavBar />);
      expect(queryByTestId("mobile-nav-bar")).toBeNull();
    });

    it("muestra solo las 4 pestañas operativas y oculta Inicio y Más para rol warehouse", async () => {
      (useSegments as jest.Mock).mockReturnValue(["products"]);
      (useAuth as jest.Mock).mockReturnValue({
        session: { access_token: "tok" },
        profile: { is_active: true },
        role: "warehouse",
      });

      const { getByText, queryByText, queryByTestId } = await render(<MobileNavBar />);
      expect(queryByText("Inicio")).toBeNull();
      expect(queryByTestId("mobile-nav-more")).toBeNull();
      expect(getByText("Productos")).toBeTruthy();
      expect(getByText("Stock")).toBeTruthy();
      expect(getByText("Kardex")).toBeTruthy();

      await fireEvent.press(getByText("Devoluc."));
      expect(router.push).toHaveBeenCalledWith("/returns");
    });

    it("muestra menú Más para Admin/Supervisor y permite abrir Reportes y Personal", async () => {
      (useAuth as jest.Mock).mockReturnValue({
        session: { access_token: "tok" },
        profile: { is_active: true },
        role: "admin",
      });

      const { getByTestId, getByText } = await render(<MobileNavBar />);
      await fireEvent.press(getByTestId("mobile-nav-more"));

      expect(getByText("Módulos Administrativos")).toBeTruthy();
      await fireEvent.press(getByText("Reportes PDF y Valorización"));
      expect(router.push).toHaveBeenCalledWith("/reports");
    });
  });

  describe("FeedbackProvider", () => {
    it("muestra y permite cerrar el toast global de confirmación", async () => {
      jest.useFakeTimers();
      const { getByText, getByLabelText, queryByTestId } = await render(
        <FeedbackProvider>
          <ToastTrigger />
        </FeedbackProvider>
      );

      await fireEvent.press(getByText("Disparar Toast"));
      expect(getByText("Guardado con éxito")).toBeTruthy();

      await fireEvent.press(getByLabelText("Cerrar notificación"));
      expect(queryByTestId("global-feedback-toast")).toBeNull();

      await fireEvent.press(getByText("Disparar Toast"));
      expect(queryByTestId("global-feedback-toast")).not.toBeNull();
      await act(async () => {
        jest.runAllTimers();
      });
      expect(queryByTestId("global-feedback-toast")).toBeNull();
      jest.useRealTimers();
    });
  });

  describe("CatalogPicker", () => {
    const sampleCatalog: any[] = [
      {
        product_id: "p-1",
        product_name: "Bomba delantera 3D",
        product_variant: "Negro-Cromado",
        quantity: 8,
        average_cost: 40000,
      },
      {
        product_id: "p-2",
        product_name: "Manigueta Racing",
        product_variant: "Dorada",
        quantity: 3,
        average_cost: 20000,
      },
    ];

    it("filtra en tiempo real por nombre o variación y selecciona producto", async () => {
      const onSelect = jest.fn();
      const { getByPlaceholderText, getByText, queryByText } = await render(
        <CatalogPicker catalog={sampleCatalog} onSelect={onSelect} showStockMeta />
      );

      await fireEvent.changeText(
        getByPlaceholderText("Buscar producto o variación..."),
        "Dorada"
      );

      expect(getByText("Manigueta Racing")).toBeTruthy();
      expect(queryByText("Bomba delantera 3D")).toBeNull();

      await fireEvent.press(getByText("Manigueta Racing"));
      expect(onSelect).toHaveBeenCalledWith(sampleCatalog[1]);
    });
  });
});
