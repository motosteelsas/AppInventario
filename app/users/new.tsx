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
import { ArrowLeft, UserPlus, ShieldAlert, CheckCircle2 } from "lucide-react-native";

export default function NewUserScreen() {
  const { role: currentRole } = useAuth();
  const { showToast } = useFeedback();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<UserRole>("warehouse");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Regla estricta:
  // - Admin puede crear Admin, Supervisor y Warehouse.
  // - Supervisor SOLO puede crear Supervisor y Warehouse (NUNCA Admin).
  const isSupervisor = currentRole === "supervisor";

  const handleCreate = async () => {
    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMessage("Por favor complete todos los campos obligatorios.");
      return;
    }

    if (password.length < 6) {
      setErrorMessage("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (isSupervisor && selectedRole === "admin") {
      setErrorMessage("Un supervisor no tiene autorización para crear usuarios administradores.");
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
          <View className="mb-4">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Contraseña de Acceso *
            </Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor="#9CA3AF"
              secureTextEntry
              className="border border-brand-border rounded-xl px-4 py-3 bg-gray-50 text-brand-black text-sm"
            />
          </View>

          {/* Selección de Rol */}
          <View className="mb-6">
            <Text className="text-xs font-bold text-brand-black uppercase tracking-wider mb-2">
              Rol del Empleado *
            </Text>
            <View className="flex-row gap-2">
              {!isSupervisor && (
                <TouchableOpacity
                  onPress={() => setSelectedRole("admin")}
                  className={`flex-1 py-3 rounded-xl items-center border ${
                    selectedRole === "admin" ? "bg-red-50 border-red-500" : "bg-white border-brand-border"
                  }`}
                >
                  <Text className={`text-xs font-bold ${selectedRole === "admin" ? "text-red-700" : "text-brand-black"}`}>
                    Admin
                  </Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                onPress={() => setSelectedRole("supervisor")}
                className={`flex-1 py-3 rounded-xl items-center border ${
                  selectedRole === "supervisor" ? "bg-gray-100 border-gray-500" : "bg-white border-brand-border"
                }`}
              >
                <Text className={`text-xs font-bold ${selectedRole === "supervisor" ? "text-brand-black" : "text-brand-gray"}`}>
                  Supervisor
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setSelectedRole("warehouse")}
                className={`flex-1 py-3 rounded-xl items-center border ${
                  selectedRole === "warehouse" ? "bg-blue-50 border-blue-500" : "bg-white border-brand-border"
                }`}
              >
                <Text className={`text-xs font-bold ${selectedRole === "warehouse" ? "text-blue-700" : "text-brand-gray"}`}>
                  Bodega
                </Text>
              </TouchableOpacity>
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
