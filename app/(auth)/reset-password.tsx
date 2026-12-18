import React from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { ArrowLeft, ShieldAlert } from "lucide-react-native";
import { useResetPassword } from "@/features/auth/hooks/useResetPassword";
import { PasswordInputField } from "@/features/auth/components/PasswordInputField";
import {
  InvalidRecoveryLinkView,
  ResetPasswordSuccessView,
  VerifyingRecoveryView,
} from "@/features/auth/components/ResetPasswordStateViews";

export default function ResetPasswordScreen() {
  const {
    hasSession,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    showNewPassword,
    toggleShowNewPassword,
    showConfirmPassword,
    toggleShowConfirmPassword,
    isVerifyingLink,
    isSubmitting,
    errorMessage,
    success,
    handleUpdatePassword,
    handleContinue,
    handleBackToLogin,
    handleRequestNewLink,
  } = useResetPassword();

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
          onPress={handleBackToLogin}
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
            <VerifyingRecoveryView />
          ) : success ? (
            <ResetPasswordSuccessView onContinue={handleContinue} />
          ) : !hasSession ? (
            <InvalidRecoveryLinkView
              errorMessage={errorMessage}
              onRequestNewLink={handleRequestNewLink}
            />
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

              <PasswordInputField
                label="Nueva Contraseña"
                value={newPassword}
                onChangeText={setNewPassword}
                placeholder="Mínimo 6 caracteres"
                visible={showNewPassword}
                onToggleVisible={toggleShowNewPassword}
                showLabel="Mostrar contraseña"
                hideLabel="Ocultar contraseña"
              />

              <PasswordInputField
                label="Confirmar Nueva Contraseña"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Repite la nueva contraseña"
                visible={showConfirmPassword}
                onToggleVisible={toggleShowConfirmPassword}
                showLabel="Mostrar confirmación"
                hideLabel="Ocultar confirmación"
                containerClassName="mb-6"
              />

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
