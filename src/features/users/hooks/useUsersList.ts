import { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { userService, UserItem } from "@/features/users/services/userService";
import { hasPermission } from "@/constants/permissions";

export type UserStatusFilter = "all" | "active" | "inactive";

/**
 * Loads system users on focus, filters by active status, and exposes RBAC flags.
 */
export function useUsersList() {
  const { role, user: currentUser } = useAuth();
  const [users, setUsers] = useState<UserItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const canManage = hasPermission(role, "users:view");
  const canCreateUser = hasPermission(role, "users:create");

  const filteredUsers = useMemo(() => {
    if (statusFilter === "active") return users.filter((u) => u.is_active);
    if (statusFilter === "inactive") return users.filter((u) => !u.is_active);
    return users;
  }, [users, statusFilter]);

  const fetchUsers = async () => {
    try {
      const data = await userService.getUsers();
      setUsers(data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (canManage) {
        fetchUsers();
      } else {
        setIsLoading(false);
      }
    }, [canManage])
  );

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchUsers();
  };

  return {
    currentUserId: currentUser?.id,
    filteredUsers,
    statusFilter,
    setStatusFilter,
    isLoading,
    isRefreshing,
    canManage,
    canCreateUser,
    handleRefresh,
  };
}
