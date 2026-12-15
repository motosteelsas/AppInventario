import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import { authService } from "@/features/auth/services/authService";
import { translateAuthError } from "@/utils/authError";
import { router } from "expo-router";
import { ArrowLeft, Mail, CheckCircle2, ShieldAlert } from "lucide-react-native";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleResetPassword = async () => {
    if (!email.trim()) {
      setErrorMessage("Por favor ingrese su correo electrónico.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await authService.resetPasswordForEmail(email);
      setSuccess(true);
    } catch (error: any) {
      setErrorMessage(
        translateAuthError(
          error,
          "Ocurrió un error al procesar la solicitud de recuperación."
        )
      );
    } finally {
      setIsSubmitting(false);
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
          onPress={() => router.back()}
          className="flex-row items-center mb-6 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">
            Volver al inicio de sesión
          </Text>
        </TouchableOpacity>

        <View className="bg-white p-6 rounded-2xl border border-brand-border shadow-sm">
          <Text className="text-xl font-bold text-brand-black mb-1">
            Recuperar Contraseña
          </Text>
          <Text className="text-brand-gray text-xs mb-6">
            Ingrese su correo corporativo registrado para recibir el enlace de restablecimiento.
          </Text>

          {success ? (
            <View className="items-center py-4">
              <CheckCircle2 size={48} color="#16A34A" />
              <Text className="text-brand-black font-bold text-base mt-3 text-center">
                Instrucciones Enviadas
              </Text>
              <Text className="text-brand-gray text-xs text-center mt-2 mb-6">
                Hemos enviado un correo a <Text className="font-semibold text-brand-black">{email}</Text> con las instrucciones para restablecer su contraseña.
              </Text>
              <TouchableOpacity
                onPress={() => router.replace("/(auth)/login")}
                className="bg-brand-black py-3 px-6 rounded-xl"
              >
                <Text className="text-white font-bold text-xs">
                  Ir al Inicio de Sesión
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

              <View className="mb-6">
                <Text className="text-xs font-semibold text-brand-black uppercase tracking-wider mb-2">
                  Correo Electrónico
                </Text>
                <View className="flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50 focus:border-brand-black">
                  <Mail size={18} color="#6B7280" />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="empleado@motosteel.com"
                    placeholderTextColor="#9CA3AF"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    className="flex-1 ml-2 text-brand-black text-sm"
                  />
                </View>
              </View>

              <TouchableOpacity
                onPress={handleResetPassword}
                disabled={isSubmitting}
                className="bg-brand-gold hover:bg-brand-goldHover py-3.5 rounded-xl flex-row items-center justify-center active:bg-yellow-500 shadow-sm transition-all"
              >
                {isSubmitting ? (
                  <ActivityIndicator color="#111111" size="small" />
                ) : (
                  <Text className="text-brand-black font-black text-sm">
                    Enviar Enlace de Recuperación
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
