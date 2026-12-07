import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { LargeSecureStore } from "@/lib/storage";

describe("LargeSecureStore (Adaptador multiplataforma SecureStore / localStorage)", () => {
  const originalOS = Platform.OS;

  afterEach(() => {
    Object.defineProperty(Platform, "OS", { value: originalOS, configurable: true });
    jest.restoreAllMocks();
  });

  describe("en plataforma nativa (iOS / Android)", () => {
    beforeEach(() => {
      Object.defineProperty(Platform, "OS", { value: "ios", configurable: true });
    });

    it("delega getItem a SecureStore.getItemAsync", async () => {
      (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce("token-abc");
      const val = await LargeSecureStore.getItem("session_key");
      expect(SecureStore.getItemAsync).toHaveBeenCalledWith("session_key");
      expect(val).toBe("token-abc");
    });

    it("retorna null si SecureStore.getItemAsync falla", async () => {
      (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error("keychain error"));
      const val = await LargeSecureStore.getItem("session_key");
      expect(val).toBeNull();
    });

    it("delega setItem a SecureStore.setItemAsync", async () => {
      await LargeSecureStore.setItem("session_key", "payload");
      expect(SecureStore.setItemAsync).toHaveBeenCalledWith("session_key", "payload");
    });

    it("delega removeItem a SecureStore.deleteItemAsync", async () => {
      await LargeSecureStore.removeItem("session_key");
      expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith("session_key");
    });
  });

  describe("en plataforma Web (localStorage)", () => {
    const storeMap = new Map<string, string>();
    const originalLocalStorage = (globalThis as any).localStorage;

    beforeEach(() => {
      storeMap.clear();
      Object.defineProperty(Platform, "OS", { value: "web", configurable: true });
      (globalThis as any).localStorage = {
        getItem: jest.fn((k: string) => storeMap.get(k) ?? null),
        setItem: jest.fn((k: string, v: string) => storeMap.set(k, v)),
        removeItem: jest.fn((k: string) => storeMap.delete(k)),
      };
    });

    afterEach(() => {
      (globalThis as any).localStorage = originalLocalStorage;
    });

    it("usa localStorage y NO invoca SecureStore en web", async () => {
      await LargeSecureStore.setItem("auth", "jwt-web");
      expect(await LargeSecureStore.getItem("auth")).toBe("jwt-web");

      await LargeSecureStore.removeItem("auth");
      expect(await LargeSecureStore.getItem("auth")).toBeNull();

      expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
      expect(SecureStore.getItemAsync).not.toHaveBeenCalled();
      expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
    });
  });
});
