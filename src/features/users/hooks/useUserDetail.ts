import { useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import { useFeedback } from "@/context/FeedbackContext";
import { userService, UserItem } from "@/features/users/services/userService";
import { UserRole } from "@/types/database";

/**
 * Loads a user's profile and inventory activity, enforces RBAC self/admin checks,
 * and handles role reassignment and account deactivation/reactivation.
 */
export function useUserDetail() {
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
  const [confirmReactivateOpen, setConfirmReactivateOpen] = useState(false);

  // Reglas de seguridad:
  // - Admin y Supervisor pueden consultar perfiles y actividad (Bodega no)
  // - Ningún usuario puede modificarse el rol ni desactivarse a sí mismo
  // - Solo el Administrador puede modificar roles, desactivar o reactivar cuentas
  const canViewUsers = hasPermission(currentRole, "users:view");
  const isSelf = currentUser?.id === id;
  const canManageUsers = hasPermission(currentRole, "users:manage");
  const canModifyRole = !isSelf && canManageUsers;
  const canDeactivate =
    !isSelf && Boolean(profileUser?.is_active) && canManageUsers;
  const canReactivate =
    !isSelf &&
    Boolean(profileUser && !profileUser.is_active) &&
    canManageUsers;

  const loadData = async () => {
    if (!id || !canViewUsers) {
      setIsLoading(false);
      return;
    }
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
      setErrorMessage(
        err?.message || "Error al cargar información del usuario."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id, canViewUsers]);

  const runAccountMutation = async (
    action: () => Promise<unknown>,
    successMessage: string,
    fallbackError: string,
    closeModal: () => void
  ) => {
    if (!id) return;
    try {
      setIsUpdating(true);
      setErrorMessage(null);
      await action();
      showToast(successMessage, "success");
      closeModal();
      loadData();
    } catch (err: any) {
      const msg = err?.message || fallbackError;
      setErrorMessage(msg);
      showToast(msg, "error");
      closeModal();
    } finally {
      setIsUpdating(false);
    }
  };

  const confirmRoleChange = async () => {
    if (!pendingRole || !id) return;
    await runAccountMutation(
      () => userService.updateUserRole(id, pendingRole),
      "Rol actualizado correctamente.",
      "No se pudo actualizar el rol.",
      () => setPendingRole(null)
    );
  };

  const confirmDeactivate = async () => {
    if (!id) return;
    await runAccountMutation(
      () => userService.deactivateUser(id),
      "El usuario ha sido desactivado.",
      "No se pudo desactivar el usuario.",
      () => setConfirmDeactivateOpen(false)
    );
  };

  const confirmReactivate = async () => {
    if (!id) return;
    await runAccountMutation(
      () => userService.reactivateUser(id),
      "El usuario ha sido reactivado.",
      "No se pudo reactivar el usuario.",
      () => setConfirmReactivateOpen(false)
    );
  };

  return {
    currentRole,
    profileUser,
    movements,
    isLoading,
    isUpdating,
    errorMessage,
    canViewUsers,
    canModifyRole,
    canDeactivate,
    canReactivate,
    pendingRole,
    setPendingRole,
    confirmDeactivateOpen,
    setConfirmDeactivateOpen,
    confirmReactivateOpen,
    setConfirmReactivateOpen,
    confirmRoleChange,
    confirmDeactivate,
    confirmReactivate,
  };
}
