import React from "react";
import { ActivityIndicator, Text, TouchableOpacity, View } from "react-native";
import { AlertTriangle, CheckCircle2 } from "lucide-react-native";

export function VerifyingRecoveryView() {
  return (
    <View className="items-center py-8">
      <ActivityIndicator size="large" color="#EAD32D" />
      <Text className="text-brand-gray text-xs mt-3">
        Verificando enlace de recuperación...
      </Text>
    </View>
  );
}

interface ResetPasswordSuccessViewProps {
  onContinue: () => void;
}

export function ResetPasswordSuccessView({
  onContinue,
}: ResetPasswordSuccessViewProps) {
  return (
    <View className="items-center py-4">
      <CheckCircle2 size={48} color="#16A34A" />
      <Text className="text-brand-black font-bold text-base mt-3 text-center">
        Contraseña Actualizada
      </Text>
      <Text className="text-brand-gray text-xs text-center mt-2 mb-6">
        Su contraseña se actualizó correctamente. Ya puede continuar usando el
        sistema.
      </Text>
      <TouchableOpacity
        onPress={onContinue}
        className="bg-brand-gold py-3 px-6 rounded-xl"
      >
        <Text className="text-brand-black font-black text-xs">
          Continuar al Sistema
        </Text>
      </TouchableOpacity>
    </View>
  );
}

interface InvalidRecoveryLinkViewProps {
  errorMessage: string | null;
  onRequestNewLink: () => void;
}

export function InvalidRecoveryLinkView({
  errorMessage,
  onRequestNewLink,
}: InvalidRecoveryLinkViewProps) {
  return (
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
        onPress={onRequestNewLink}
        className="bg-brand-black py-3 px-6 rounded-xl"
      >
        <Text className="text-white font-bold text-xs">
          Solicitar Nuevo Enlace
        </Text>
      </TouchableOpacity>
    </View>
  );
}
