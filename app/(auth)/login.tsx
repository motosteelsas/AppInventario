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
  Image,
} from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { translateAuthError } from "@/utils/authError";
import { router } from "expo-router";
import { ShieldAlert, Mail, Lock, LogIn, Eye, EyeOff } from "lucide-react-native";

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password) {
      setErrorMessage("Por favor ingrese su correo electrónico y contraseña.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await signIn(email, password);
      // La redirección ocurrirá automáticamente por el AuthProvider y RootLayout
    } catch (error: any) {
      setErrorMessage(
        translateAuthError(
          error,
          "Credenciales inválidas. Verifique su correo y contraseña."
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
        {/* Marca Moto Steel */}
        <View className="items-center mb-6">
          <View className="w-16 h-16 rounded-2xl bg-brand-black items-center justify-center mb-3 shadow-sm border border-brand-gold/30 overflow-hidden">
            <Image
              source={require("../../assets/icon.png")}
              style={{ width: 44, height: 44 }}
              resizeMode="contain"
            />
          </View>
          <Text className="text-2xl font-black text-brand-black tracking-tight">
            MOTO STEEL
          </Text>
          <Text className="text-brand-gray text-xs font-semibold tracking-wider uppercase">
            Sistema de Gestión de Inventario
          </Text>
        </View>

        {/* Tarjeta de Formulario */}
        <View className="bg-white p-6 rounded-2xl border border-brand-border shadow-sm">
          <Text className="text-xl font-bold text-brand-black mb-1">
            Iniciar Sesión
          </Text>
          <Text className="text-brand-gray text-xs mb-6">
            Acceso exclusivo para empleados autorizados de Moto Steel.
          </Text>

          {/* Mensaje de Error */}
          {errorMessage && (
            <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
              <ShieldAlert size={18} color="#DC2626" />
              <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">
                {errorMessage}
              </Text>
            </View>
          )}

          {/* Campo Correo */}
          <View className="mb-4">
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
                autoComplete="email"
                className="flex-1 ml-2 text-brand-black text-sm"
              />
            </View>
          </View>

          {/* Campo Contraseña */}
          <View className="mb-6">
            <Text className="text-xs font-semibold text-brand-black uppercase tracking-wider mb-2">
              Contraseña
            </Text>
            <View className="flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50 focus:border-brand-black">
              <Lock size={18} color="#6B7280" />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor="#9CA3AF"
                secureTextEntry={!showPassword}
                autoComplete="current-password"
                className="flex-1 ml-2 text-brand-black text-sm"
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                testID="toggle-password-visibility"
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                className="ml-2 p-1 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff size={18} color="#6B7280" />
                ) : (
                  <Eye size={18} color="#6B7280" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Botón Ingresar */}
          <TouchableOpacity
            onPress={handleLogin}
            disabled={isSubmitting}
            className="bg-brand-gold hover:bg-brand-goldHover py-3.5 rounded-xl flex-row items-center justify-center active:bg-yellow-500 shadow-sm transition-all"
          >
            {isSubmitting ? (
              <ActivityIndicator color="#111111" size="small" />
            ) : (
              <>
                <LogIn size={18} color="#111111" />
                <Text className="text-brand-black font-black text-sm ml-2">
                  Ingresar al Sistema
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* Enlaces de Recuperar y Registrarse */}
          <View className="mt-4 gap-2 items-center">
            <TouchableOpacity
              onPress={() => router.push("/(auth)/forgot-password")}
              className="py-1"
            >
              <Text className="text-brand-gray text-xs font-medium hover:text-brand-black">
                ¿Olvidó su contraseña? Recupérela aquí
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push("/(auth)/register")}
              className="py-1"
            >
              <Text className="text-yellow-700 font-bold text-xs hover:underline">
                ¿No tienes cuenta? Regístrate aquí
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Aviso de seguridad */}
        <View className="mt-8 items-center">
          <Text className="text-brand-gray text-xs text-center">
            Acceso auditado y registrado bajo políticas de seguridad interna.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
