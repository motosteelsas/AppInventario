import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useAuth } from "@/features/auth/context/AuthContext";
import { userService } from "@/features/users/services/userService";
import { UserRole } from "@/types/database";
import { router } from "expo-router";
import { useFeedback } from "@/context/FeedbackContext";
import { ArrowLeft, UserPlus, ShieldAlert } from "lucide-react-native";
import { PasswordInputField } from "@/features/auth/components/PasswordInputField";
import { ROLE_UI_OPTIONS } from "@/features/users/constants/roleUi";
import { hasPermission } from "@/constants/permissions";

export default function NewUserScreen() {
  const { role: currentRole } = useAuth();
  const { showToast } = useFeedback();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<UserRole>("warehouse");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Regla estricta: únicamente el Administrador puede crear usuarios
  const isAuthorized = hasPermission(currentRole, "users:create");

  const handleCreate = async () => {
    if (!isAuthorized) {
      setErrorMessage("Solo el Administrador tiene autorización para crear usuarios.");
      return;
    }

    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMessage("Por favor complete todos los campos obligatorios.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await userService.createUser({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role: selectedRole,
      });

      showToast(
        `Usuario ${fullName.trim()} creado con rol ${selectedRole.toUpperCase()}.`,
        "success"
      );
      router.back();
    } catch (err: any) {
      setErrorMessage(err?.message || "Ocurrió un error al crear el usuario.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isAuthorized) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ShieldAlert size={48} color="#DC2626" />
        <Text className="text-brand-black font-black text-xl mt-3 text-center">
          Acceso Denegado
        </Text>
        <Text className="text-brand-gray text-xs text-center mt-1 mb-6">
          Solo el Administrador tiene autorización para crear usuarios del sistema.
        </Text>
        <TouchableOpacity
          onPress={() => router.back()}
          className="bg-brand-black px-6 py-3 rounded-xl"
        >
          <Text className="text-white font-bold text-xs">Regresar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      className="flex-1 bg-brand-surface"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        className="w-full max-w-2xl mx-auto p-4 md:p-8"
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          onPress={() => router.back()}
          className="flex-row items-center mb-4 self-start"
        >
          <ArrowLeft size={20} color="#121212" />
          <Text className="text-brand-black font-semibold text-sm ml-2">Volver a Usuarios</Text>
        </TouchableOpacity>

        <View className="bg-white p-6 rounded-2xl border border-brand-border shadow-sm">
          <View className="flex-row items-center mb-4">
            <View className="w-10 h-10 rounded-xl bg-gray-100 items-center justify-center mr-3">
              <UserPlus size={22} color="#121212" />
            </View>
            <View className="flex-1">
              <Text className="text-xl font-black text-brand-black">Registrar Empleado</Text>
              <Text className="text-brand-gray text-xs">Creación de cuenta con rol asignado</Text>
            </View>
          </View>

          {errorMessage && (
            <View className="flex-row items-center bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
              <ShieldAlert size={18} color="#DC2626" />
              <Text className="text-red-700 text-xs ml-2 flex-1 font-medium">{errorMessage}</Text>
            </View>
          )}

          {/* Nombre */}
          <View className="mb-4">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Nombre Completo *
            </Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              placeholder="Ej: Carlos Ramírez"
              placeholderTextColor="#9CA3AF"
              className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm"
            />
          </View>

          {/* Correo */}
          <View className="mb-4">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Correo Electrónico *
            </Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="carlos@motosteel.com"
              placeholderTextColor="#9CA3AF"
              autoCapitalize="none"
              keyboardType="email-address"
              className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm"
            />
          </View>

          {/* Contraseña temporal */}
          <PasswordInputField
            label="Contraseña de Acceso *"
            value={password}
            onChangeText={setPassword}
            placeholder="Mínimo 6 caracteres"
            visible={showPassword}
            onToggleVisible={() => setShowPassword((prev) => !prev)}
            showLabel="Mostrar contraseña"
            hideLabel="Ocultar contraseña"
            showLeftIcon={false}
            labelClassName="text-xs font-bold text-brand-black uppercase tracking-wider mb-2"
            inputRowClassName="flex-row items-center border border-brand-border rounded-xl px-4 py-2.5 bg-gray-50"
          />

          {/* Selección de Rol */}
          <View className="mb-6">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Rol del Empleado *
            </Text>
            <View className="flex-row gap-2">
              {ROLE_UI_OPTIONS.map((opt) => {
                const isSelected = selectedRole === opt.role;
                return (
                  <TouchableOpacity
                    key={opt.role}
                    onPress={() => setSelectedRole(opt.role)}
                    className={`flex-1 py-3 rounded-xl items-center border ${
                      isSelected
                        ? opt.selectorActiveBgClass
                        : "bg-white border-brand-border"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        isSelected ? opt.activeTextClass : opt.inactiveTextClass
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Botones */}
          <View className="flex-row items-center gap-3">
            <TouchableOpacity
              onPress={() => router.back()}
              disabled={isSubmitting}
              className="flex-1 py-3.5 rounded-xl border border-brand-border bg-gray-50 items-center justify-center"
            >
              <Text className="text-brand-black font-semibold text-sm">Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleCreate}
              disabled={isSubmitting}
              className="flex-1 py-3.5 rounded-xl bg-brand-black items-center justify-center active:bg-neutral-800"
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text className="text-white font-bold text-sm">Crear Usuario</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
