import * as Linking from "expo-linking";
import { Platform } from "react-native";
import { supabase } from "@/lib/supabase";
import { UserRole } from "@/types/database";
import { translateAuthError } from "@/utils/authError";

export { translateAuthError };

export function getPasswordResetRedirectUrl(): string {
  if (
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    window.location?.origin
  ) {
    return `${window.location.origin}/reset-password`;
  }
  return Linking.createURL("reset-password");
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  created_at: string;
}

export const authService = {
  async signIn(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) {
      throw new Error(
        translateAuthError(error, "Credenciales inválidas. Verifique su correo y contraseña.")
      );
    }
    return data;
  },

  async signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(translateAuthError(error, "Error al cerrar sesión."));
  },

  async resetPasswordForEmail(email: string) {
    const { data, error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: getPasswordResetRedirectUrl(),
      }
    );
    if (error) {
      throw new Error(
        translateAuthError(error, "Ocurrió un error al procesar la solicitud de recuperación.")
      );
    }
    return data;
  },

  async updatePassword(newPassword: string) {
    const { data, error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      throw new Error(
        translateAuthError(error, "No fue posible actualizar la contraseña.")
      );
    }
    return data;
  },

  async fetchUserProfile(userId: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, role, is_active, created_at")
      .eq("id", userId)
      .single();

    if (error) {
      console.error("Error al obtener perfil de usuario:", error);
      return null;
    }
    return data as UserProfile;
  },
};
