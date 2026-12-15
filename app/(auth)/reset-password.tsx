import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Linking from "expo-linking";
import { router } from "expo-router";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldAlert,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/features/auth/context/AuthContext";
import { authService } from "@/features/auth/services/authService";
import { translateAuthError } from "@/utils/authError";

interface RecoveryUrlParams {
  accessToken: string | null;
  refreshToken: string | null;
  code: string | null;
  errorDescription: string | null;
}

function parseRecoveryUrl(rawUrl: string | null | undefined): RecoveryUrlParams {
  if (!rawUrl) {
    return {
      accessToken: null,
      refreshToken: null,
      code: null,
      errorDescription: null,
    };
  }

  const hashPart = rawUrl.includes("#") ? rawUrl.split("#")[1] : "";
  const beforeHash = rawUrl.split("#")[0] || "";
  const queryPart = beforeHash.includes("?") ? beforeHash.split("?")[1] : "";

  const hashParams = new URLSearchParams(hashPart);
  const queryParams = new URLSearchParams(queryPart);

  return {
    accessToken:
      hashParams.get("access_token") || queryParams.get("access_token"),
    refreshToken:
      hashParams.get("refresh_token") || queryParams.get("refresh_token"),
    code: queryParams.get("code") || hashParams.get("code"),
    errorDescription:
      hashParams.get("error_description") ||
      queryParams.get("error_description"),
  };
}

export default function ResetPasswordScreen() {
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

  const handleContinue = () => {
    clearPasswordRecovery();
    if (role === "admin") {
      router.replace("/(admin)");
    } else if (role === "supervisor") {
      router.replace("/(supervisor)");
    } else if (role === "warehouse") {
      router.replace("/(warehouse)");
    } else {
      router.replace("/(auth)/login");
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-brand-surface justify-center items-center"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: "center" }}
        className="w-full max-w-md p-6"
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          onPress={() => {
            clearPasswordRecovery();
            router.replace("/(auth)/login");
          }}
          className="flex-row items-center mb-6 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">
            Volver al inicio de sesión
          </Text>
        </TouchableOpacity>

        <View className="bg-white p-6 rounded-2xl border border-brand-border shadow-sm">
          <Text className="text-xl font-bold text-brand-black mb-1">
            Restablecer Contraseña
          </Text>
          <Text className="text-brand-gray text-xs mb-6">
            Ingrese su nueva contraseña para acceder a Moto Steel Inventory.
          </Text>

          {isVerifyingLink ? (
            <View className="items-center py-8">
              <ActivityIndicator size="large" color="#EAD32D" />
              <Text className="text-brand-gray text-xs mt-3">
                Verificando enlace de recuperación...
              </Text>
            </View>
          ) : success ? (
            <View className="items-center py-4">
              <CheckCircle2 size={48} color="#16A34A" />
              <Text className="text-brand-black font-bold text-base mt-3 text-center">
                Contraseña Actualizada
              </Text>
              <Text className="text-brand-gray text-xs text-center mt-2 mb-6">
                Su contraseña se actualizó correctamente. Ya puede continuar usando el sistema.
              </Text>
              <TouchableOpacity
                onPress={handleContinue}
                className="bg-brand-gold py-3 px-6 rounded-xl"
              >
                <Text className="text-brand-black font-black text-xs">
                  Continuar al Sistema
                </Text>
              </TouchableOpacity>
            </View>
          ) : !session ? (
            <View className="items-center py-4">
              <AlertTriangle size={44} color="#DC2626" />
              <Text className="text-brand-black font-bold text-base mt-3 text-center">
                Enlace Inválido o Expirado
              </Text>
              <Text className="text-brand-gray text-xs text-center mt-2 mb-6">
                {errorMessage ||
                  "El enlace de recuperación ya fue utilizado o expiró. Solicite uno nuevo desde recuperar contraseña."}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  clearPasswordRecovery();
                  router.replace("/(auth)/forgot-password");
                }}
                className="bg-brand-black py-3 px-6 rounded-xl"
              >
                <Text className="text-white font-bold text-xs">
                  Solicitar Nuevo Enlace
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              {errorMessage && (
                <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
                  <ShieldAlert size={18} color="#DC2626" />
                  <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">
                    {errorMessage}
                  </Text>
                </View>
              )}

              <View className="mb-4">
                <Text className="text-xs font-semibold text-brand-black uppercase tracking-wider mb-2">
                  Nueva Contraseña
                </Text>
                <View className="flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50 focus:border-brand-black">
                  <Lock size={18} color="#6B7280" />
                  <TextInput
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="Mínimo 6 caracteres"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={!showNewPassword}
                    autoComplete="new-password"
                    className="flex-1 ml-2 text-brand-black text-sm"
                  />
                  <TouchableOpacity
                    onPress={() => setShowNewPassword((prev) => !prev)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showNewPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                    }
                    className="ml-2 p-1"
                  >
                    {showNewPassword ? (
                      <EyeOff size={18} color="#6B7280" />
                    ) : (
                      <Eye size={18} color="#6B7280" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              <View className="mb-6">
                <Text className="text-xs font-semibold text-brand-black uppercase tracking-wider mb-2">
                  Confirmar Nueva Contraseña
                </Text>
                <View className="flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50 focus:border-brand-black">
                  <Lock size={18} color="#6B7280" />
                  <TextInput
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Repite la nueva contraseña"
                    placeholderTextColor="#9CA3AF"
                    secureTextEntry={!showConfirmPassword}
                    autoComplete="new-password"
                    className="flex-1 ml-2 text-brand-black text-sm"
                  />
                  <TouchableOpacity
                    onPress={() => setShowConfirmPassword((prev) => !prev)}
                    accessibilityRole="button"
                    accessibilityLabel={
                      showConfirmPassword
                        ? "Ocultar confirmación"
                        : "Mostrar confirmación"
                    }
                    className="ml-2 p-1"
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={18} color="#6B7280" />
                    ) : (
                      <Eye size={18} color="#6B7280" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                onPress={handleUpdatePassword}
                disabled={isSubmitting}
                className="bg-brand-gold hover:bg-brand-goldHover py-3.5 rounded-xl flex-row items-center justify-center active:bg-yellow-500 shadow-sm transition-all"
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#111111" size="small" />
                ) : (
                  <Text className="text-brand-black font-black text-sm">
                    Guardar Nueva Contraseña
                  </Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
