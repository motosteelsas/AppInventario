import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from "react-native";
import { useLocalSearchParams, router } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { userService, UserItem } from "@/features/users/services/userService";
import { UserRole } from "@/types/database";
import { ConfirmModal } from "@/components/ConfirmModal";
import { useFeedback } from "@/context/FeedbackContext";
import {
  ArrowLeft,
  User,
  Shield,
  ShieldAlert,
  UserX,
  History,
  CheckCircle2,
  Calendar,
} from "lucide-react-native";
import { formatColombiaDate } from "@/utils/dateFormat";

export default function UserDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role: currentRole, user: currentUser } = useAuth();
  const { showToast } = useFeedback();
  const [profileUser, setProfileUser] = useState<UserItem | null>(null);
  const [movements, setMovements] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<UserRole | null>(null);
  const [confirmDeactivateOpen, setConfirmDeactivateOpen] = useState(false);

  // Reglas de seguridad:
  // - Ningún usuario puede modificarse el rol a sí mismo
  // - Nadie puede desactivar su propia cuenta
  // - Supervisor NO puede modificar roles de Admin ni desactivar Admin
  const isSelf = currentUser?.id === id;
  const isTargetAdmin = profileUser?.role === "admin";
  const canModifyRole =
    !isSelf && (currentRole === "admin" || (currentRole === "supervisor" && !isTargetAdmin));
  const canDeactivate =
    !isSelf && profileUser?.is_active && (currentRole === "admin" || (currentRole === "supervisor" && !isTargetAdmin));

  const loadData = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const [u, movs] = await Promise.all([
        userService.getUserById(id),
        userService.getUserMovements(id),
      ]);
      setProfileUser(u);
      setMovements(movs);
    } catch (err: any) {
      setErrorMessage(err?.message || "Error al cargar información del usuario.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleRoleChange = (newRole: UserRole) => {
    setPendingRole(newRole);
  };

  const confirmRoleChange = async () => {
    if (!pendingRole || !id) return;
    try {
      setIsUpdating(true);
      setErrorMessage(null);
      await userService.updateUserRole(id, pendingRole);
      showToast("Rol actualizado correctamente.", "success");
      setPendingRole(null);
      loadData();
    } catch (err: any) {
      const msg = err?.message || "No se pudo actualizar el rol.";
      setErrorMessage(msg);
      showToast(msg, "error");
      setPendingRole(null);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeactivate = () => {
    setConfirmDeactivateOpen(true);
  };

  const confirmDeactivate = async () => {
    if (!id) return;
    try {
      setIsUpdating(true);
      setErrorMessage(null);
      await userService.deactivateUser(id);
      showToast("El usuario ha sido desactivado.", "success");
      setConfirmDeactivateOpen(false);
      loadData();
    } catch (err: any) {
      const msg = err?.message || "No se pudo desactivar el usuario.";
      setErrorMessage(msg);
      showToast(msg, "error");
      setConfirmDeactivateOpen(false);
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <ActivityIndicator size="large" color="#DC2626" />
        <Text className="text-brand-gray text-xs mt-3">Cargando perfil...</Text>
      </View>
    );
  }

  if (!profileUser) {
    return (
      <View className="flex-1 bg-brand-surface items-center justify-center p-6">
        <Text className="text-brand-black font-bold text-base">Usuario no encontrado</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-brand-surface">
      <View className="w-full max-w-4xl mx-auto p-4 md:p-8">
      <TouchableOpacity
        onPress={() => router.back()}
        className="flex-row items-center mb-4 self-start"
      >
        <ArrowLeft size={20} color="#121212" />
        <Text className="text-brand-black font-semibold text-sm ml-2">Volver a Usuarios</Text>
      </TouchableOpacity>

      {errorMessage ? (
        <View className="bg-red-50 border border-red-200 p-3 rounded-xl mb-4">
          <Text className="text-red-700 text-xs font-medium">{errorMessage}</Text>
        </View>
      ) : null}

      {/* Tarjeta de Información */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
        <View className="flex-row items-center justify-between mb-2">
          <Text className="text-2xl font-black text-brand-black">{profileUser.full_name}</Text>
          <View className={`px-2.5 py-1 rounded-lg ${profileUser.is_active ? "bg-emerald-100" : "bg-gray-100"}`}>
            <Text className={`text-[10px] font-bold uppercase ${profileUser.is_active ? "text-emerald-800" : "text-gray-600"}`}>
              {profileUser.is_active ? "Cuenta Activa" : "Cuenta Inactiva"}
            </Text>
          </View>
        </View>
        <Text className="text-brand-gray text-xs mb-4">{profileUser.email}</Text>

        <View className="pt-3 border-t border-gray-100 flex-row items-center justify-between">
          <Text className="text-xs text-brand-gray">Rol Actual:</Text>
          <Text className="text-xs font-black uppercase text-brand-black">{profileUser.role}</Text>
        </View>

        <View className="pt-2 flex-row items-center justify-between">
          <Text className="text-xs text-brand-gray">Fecha de Creación:</Text>
          <Text className="text-xs font-medium text-brand-black">
            {formatColombiaDate(profileUser.created_at)}
          </Text>
        </View>
      </View>

      {/* Asignación de Roles Segura */}
      {canModifyRole && (
        <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-4">
          <Text className="text-sm font-bold text-brand-black uppercase tracking-wider mb-3">
            Asignar Rol
          </Text>
          <View className="flex-row gap-2">
            {currentRole === "admin" && (
              <TouchableOpacity
                onPress={() => handleRoleChange("admin")}
                disabled={profileUser.role === "admin" || isUpdating}
                className={`flex-1 py-2.5 rounded-xl items-center border ${
                  profileUser.role === "admin" ? "bg-red-50 border-red-200" : "bg-white border-brand-border"
                }`}
              >
                <Text className={`text-xs font-bold ${profileUser.role === "admin" ? "text-red-700" : "text-brand-black"}`}>
                  Admin
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={() => handleRoleChange("supervisor")}
              disabled={profileUser.role === "supervisor" || isUpdating}
              className={`flex-1 py-2.5 rounded-xl items-center border ${
                profileUser.role === "supervisor" ? "bg-gray-100 border-gray-300" : "bg-white border-brand-border"
              }`}
            >
              <Text className={`text-xs font-bold ${profileUser.role === "supervisor" ? "text-brand-black" : "text-brand-gray"}`}>
                Supervisor
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => handleRoleChange("warehouse")}
              disabled={profileUser.role === "warehouse" || isUpdating}
              className={`flex-1 py-2.5 rounded-xl items-center border ${
                profileUser.role === "warehouse" ? "bg-blue-50 border-blue-200" : "bg-white border-brand-border"
              }`}
            >
              <Text className={`text-xs font-bold ${profileUser.role === "warehouse" ? "text-blue-700" : "text-brand-gray"}`}>
                Bodega
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Botón de Desactivación */}
      {canDeactivate && (
        <TouchableOpacity
          onPress={handleDeactivate}
          disabled={isUpdating}
          className="bg-red-50 border border-red-200 p-3.5 rounded-2xl flex-row items-center justify-center mb-6"
        >
          {isUpdating ? (
            <ActivityIndicator color="#DC2626" size="small" />
          ) : (
            <>
              <UserX size={18} color="#DC2626" />
              <Text className="text-red-700 font-bold text-xs ml-2">Desactivar Cuenta de Usuario</Text>
            </>
          )}
        </TouchableOpacity>
      )}

      {/* Historial de Movimientos Realizados por este Usuario */}
      <View className="bg-white p-5 rounded-2xl border border-brand-border shadow-sm mb-8">
        <View className="flex-row items-center mb-4">
          <History size={18} color="#121212" />
          <Text className="text-base font-bold text-brand-black ml-2">
            Movimientos Realizados ({movements.length})
          </Text>
        </View>

        {movements.length === 0 ? (
          <Text className="text-brand-gray text-xs text-center py-4">
            Este usuario no ha registrado movimientos de inventario.
          </Text>
        ) : (
          movements.map((m) => (
            <TouchableOpacity
              key={m.id}
              onPress={() => router.push(`/movements/${m.id}`)}
              className="py-2.5 border-b border-gray-100 last:border-b-0 flex-row items-center justify-between"
            >
              <View>
                <Text className="text-brand-black font-semibold text-xs uppercase">
                  #{m.movement_number} •{" "}
                  {m.movement_type === "receipt"
                    ? "Entrada"
                    : m.movement_type === "issue"
                    ? "Salida"
                    : m.movement_type === "adjustment_in"
                    ? "Ajuste (+)"
                    : m.movement_type === "adjustment_out"
                    ? "Ajuste (-)"
                    : m.movement_type}
                </Text>
                <Text className="text-brand-gray text-[10px]">
                  {formatColombiaDate(m.created_at)}
                </Text>
              </View>
              <Text className="text-brand-red font-bold text-xs">Ver detalle ›</Text>
            </TouchableOpacity>
          ))
        )}
      </View>
      </View>

      <ConfirmModal
        visible={pendingRole !== null}
        title="Confirmar Cambio de Rol"
        message={`¿Desea asignar el rol "${pendingRole?.toUpperCase()}" a ${profileUser.full_name}? Esta acción quedará registrada en auditoría.`}
        confirmLabel="Confirmar"
        isLoading={isUpdating}
        onConfirm={confirmRoleChange}
        onCancel={() => setPendingRole(null)}
      />

      <ConfirmModal
        visible={confirmDeactivateOpen}
        title="Confirmar Desactivación de Cuenta"
        message={`¿Está seguro de que desea desactivar la cuenta de ${profileUser.full_name}? El usuario perderá acceso inmediato pero se conservará su historial y movimientos.`}
        confirmLabel="Desactivar"
        destructive
        isLoading={isUpdating}
        onConfirm={confirmDeactivate}
        onCancel={() => setConfirmDeactivateOpen(false)}
      />
    </ScrollView>
  );
}
