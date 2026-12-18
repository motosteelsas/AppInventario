import { useEffect, useState } from "react";
import { Platform } from "react-native";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/features/auth/context/AuthContext";
import { authService } from "@/features/auth/services/authService";
import { translateAuthError } from "@/utils/authError";
import { parseRecoveryUrl } from "@/features/auth/utils/recoveryUrl";

const ROLE_HOME_ROUTES: Record<string, string> = {
  admin: "/(admin)",
  supervisor: "/(supervisor)",
  warehouse: "/products",
};

/**
 * Verifies Supabase password recovery deep links/URL tokens, manages password reset state,
 * validates matching passwords, and navigates after recovery completion.
 */
export function useResetPassword() {
  const { session, role, clearPasswordRecovery } = useAuth();
  const incomingUrl = Linking.useURL();

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isVerifyingLink, setIsVerifyingLink] = useState(!session);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    let active = true;

    const verifyRecoveryLink = async () => {
      const targetUrl =
        incomingUrl ||
        (Platform.OS === "web" && typeof window !== "undefined"
          ? window.location.href
          : null);

      const { accessToken, refreshToken, code, errorDescription } =
        parseRecoveryUrl(targetUrl);

      if (errorDescription) {
        if (active) {
          setErrorMessage(
            "El enlace de recuperación es inválido o ha expirado. Solicite uno nuevo."
          );
          setIsVerifyingLink(false);
        }
        return;
      }

      if (session) {
        if (active) setIsVerifyingLink(false);
        return;
      }

      try {
        if (accessToken && refreshToken) {
          const { error } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
        } else if (code) {
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) throw error;
        }
      } catch (err: any) {
        if (active) {
          setErrorMessage(
            translateAuthError(
              err,
              "El enlace de recuperación es inválido o ha expirado."
            )
          );
        }
      } finally {
        if (active) setIsVerifyingLink(false);
      }
    };

    void verifyRecoveryLink();
    return () => {
      active = false;
    };
  }, [incomingUrl, session]);

  const handleUpdatePassword = async () => {
    if (!newPassword || newPassword.length < 6) {
      setErrorMessage("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage("Las contraseñas no coinciden.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await authService.updatePassword(newPassword);
      clearPasswordRecovery();
      setSuccess(true);
    } catch (error: any) {
      setErrorMessage(
        translateAuthError(
          error,
          "No fue posible actualizar la contraseña. Solicite un nuevo enlace."
        )
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const navigateClearingRecovery = (destination: string) => {
    clearPasswordRecovery();
    router.replace(destination as any);
  };

  const handleContinue = () => {
    const destination =
      (role && ROLE_HOME_ROUTES[role]) || "/(auth)/login";
    navigateClearingRecovery(destination);
  };

  return {
    hasSession: Boolean(session),
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showNewPassword,
    toggleShowNewPassword: () => setShowNewPassword((prev) => !prev),
    showConfirmPassword,
    toggleShowConfirmPassword: () => setShowConfirmPassword((prev) => !prev),
    isVerifyingLink,
    isSubmitting,
    errorMessage,
    success,
    handleUpdatePassword,
    handleContinue,
    handleBackToLogin: () => navigateClearingRecovery("/(auth)/login"),
    handleRequestNewLink: () =>
      navigateClearingRecovery("/(auth)/forgot-password"),
  };
}
