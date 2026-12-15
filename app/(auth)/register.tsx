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
import { supabase } from "@/lib/supabase";
import { translateAuthError } from "@/utils/authError";
import { router } from "expo-router";
import { ShieldAlert, Mail, Lock, User, UserPlus, ArrowLeft, CheckCircle2 } from "lucide-react-native";

export default function RegisterScreen() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMessage("Por favor complete todos los campos obligatorios.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Las contraseñas no coinciden.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      // 1. Registro directo en Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
        },
      });

      if (error) throw error;

      if (data?.user) {
        // 2. Asegurar creación inmediata del perfil en la tabla profiles
        const { error: profileError } = await supabase.from("profiles").upsert({
          id: data.user.id,
          email: email.trim().toLowerCase(),
          full_name: fullName.trim(),
          role: "admin", // Asignamos admin por defecto para el primer registro
          is_active: true,
        });

        if (profileError) {
          console.error("Error al crear perfil:", profileError);
        }

        setSuccessMessage("¡Cuenta creada exitosamente! Redirigiendo al login...");
        setTimeout(() => {
          router.replace("/(auth)/login");
        }, 1500);
      }
    } catch (error: any) {
      setErrorMessage(
        translateAuthError(error, "Ocurrió un error al registrar la cuenta.")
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
            Registro de Usuario Administrador
          </Text>
        </View>

        {/* Tarjeta de Formulario */}
        <View className="bg-white p-6 rounded-2xl border border-brand-border shadow-sm">
          <Text className="text-xl font-bold text-brand-black mb-1">
            Crear Cuenta
          </Text>
          <Text className="text-brand-gray text-xs mb-5">
            Registra tu cuenta de acceso directo al sistema.
          </Text>

          {/* Mensajes de Alerta */}
          {errorMessage && (
            <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
              <ShieldAlert size={18} color="#DC2626" />
              <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">
                {errorMessage}
              </Text>
            </View>
          )}

          {successMessage && (
            <View className="flex-row items-center bg-emerald-50 border border-emerald-200 p-3 rounded-xl mb-4">
              <CheckCircle2 size={18} color="#059669" />
              <Text className="text-emerald-800 text-xs ml-2 flex-1 font-medium">
                {successMessage}
              </Text>
            </View>
          )}

          {/* Nombre Completo */}
          <View className="mb-4">
            <Text className="text-xs font-semibold text-brand-black uppercase tracking-wider mb-2">
              Nombre Completo
            </Text>
            <View className="flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50">
              <User size={18} color="#6B7280" />
              <TextInput
                value={fullName}
                onChangeText={setFullName}
                placeholder="Nombre y Apellidos"
                placeholderTextColor="#9CA3AF"
                className="flex-1 ml-2 text-brand-black text-sm"
              />
            </View>
          </View>

          {/* Correo Electrónico */}
          <View className="mb-4">
            <Text className="text-xs font-semibold text-brand-black uppercase tracking-wider mb-2">
              Correo Electrónico
            </Text>
            <View className="flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50">
              <Mail size={18} color="#6B7280" />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="admin@motosteel.com"
                placeholderTextColor="#9CA3AF"
                autoCapitalize="none"
                keyboardType="email-address"
                autoComplete="email"
                className="flex-1 ml-2 text-brand-black text-sm"
              />
            </View>
          </View>

          {/* Contraseña */}
          <View className="mb-4">
            <Text className="text-xs font-semibold text-brand-black uppercase tracking-wider mb-2">
              Contraseña
            </Text>
            <View className="flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50">
              <Lock size={18} color="#6B7280" />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="Mínimo 6 caracteres"
                placeholderTextColor="#9CA3AF"
                secureTextEntry
                className="flex-1 ml-2 text-brand-black text-sm"
              />
            </View>
          </View>

          {/* Confirmar Contraseña */}
          <View className="mb-6">
            <Text className="text-xs font-semibold text-brand-black uppercase tracking-wider mb-2">
              Confirmar Contraseña
            </Text>
            <View className="flex-row items-center border border-brand-border rounded-xl px-3 py-2.5 bg-gray-50">
              <Lock size={18} color="#6B7280" />
              <TextInput
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                placeholder="Repite la contraseña"
                placeholderTextColor="#9CA3AF"
                secureTextEntry
                className="flex-1 ml-2 text-brand-black text-sm"
              />
            </View>
          </View>

          {/* Botón Registrarse */}
          <TouchableOpacity
            onPress={handleRegister}
            disabled={isSubmitting}
            className="bg-brand-gold hover:bg-brand-goldHover py-3.5 rounded-xl flex-row items-center justify-center active:bg-yellow-500 shadow-sm transition-all"
          >
            {isSubmitting ? (
              <ActivityIndicator color="#111111" size="small" />
            ) : (
              <>
                <UserPlus size={18} color="#111111" />
                <Text className="text-brand-black font-black text-sm ml-2">
                  Crear Cuenta Ahora
                </Text>
              </>
            )}
          </TouchableOpacity>

          {/* Regresar al Login */}
          <TouchableOpacity
            onPress={() => router.push("/(auth)/login")}
            className="mt-4 flex-row items-center justify-center py-2"
          >
            <ArrowLeft size={16} color="#6B7280" />
            <Text className="text-brand-gray text-xs font-medium ml-1.5 hover:text-brand-black">
              ¿Ya tienes cuenta? Iniciar Sesión
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
