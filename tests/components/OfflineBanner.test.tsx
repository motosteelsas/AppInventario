import React from "react";
import { render, act } from "@testing-library/react-native";
import NetInfo from "@react-native-community/netinfo";
import { OfflineBanner } from "@/components/OfflineBanner";

describe("OfflineBanner + useNetworkStatus", () => {
  let listenerCallback: ((state: any) => void) | null = null;

  beforeEach(() => {
    listenerCallback = null;
    (NetInfo.addEventListener as jest.Mock).mockImplementation((cb) => {
      listenerCallback = cb;
      return jest.fn();
    });
  });

  it("no renderiza ningún aviso cuando hay conexión a internet", async () => {
    const { queryByText } = await render(<OfflineBanner />);
    expect(
      queryByText(/Sin conexión a internet/i)
    ).toBeNull();
  });

  it("muestra el banner de alerta al perder conectividad y lo oculta al recuperarla", async () => {
    const { queryByText, getByText } = await render(<OfflineBanner />);
    expect(listenerCallback).not.toBeNull();

    await act(async () => {
      listenerCallback!({ isConnected: false, isInternetReachable: false });
    });

    expect(
      getByText("Sin conexión a internet • Operaciones de inventario deshabilitadas")
    ).toBeTruthy();

    await act(async () => {
      listenerCallback!({ isConnected: true, isInternetReachable: true });
    });

    expect(queryByText(/Sin conexión a internet/i)).toBeNull();
  });
});
