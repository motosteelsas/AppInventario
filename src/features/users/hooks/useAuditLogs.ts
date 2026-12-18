import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import {
  AuditLogItem,
  userService,
} from "@/features/users/services/userService";
import { hasPermission } from "@/constants/permissions";

export const AUDIT_PAGE_SIZE = 30;

/**
 * Loads paginated audit log entries on focus and validates audit RBAC access.
 */
export function useAuditLogs() {
  const { role } = useAuth();
  const canViewAudit = hasPermission(role, "audit:view");
  const [logs, setLogs] = useState<AuditLogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [nextOffset, setNextOffset] = useState(0);

  const fetchLogs = async (append = false, offsetOverride = 0) => {
    try {
      const requestOffset = append ? offsetOverride : 0;
      const data = await userService.getAuditLogs({
        limit: AUDIT_PAGE_SIZE,
        offset: requestOffset,
      });
      if (append) {
        setLogs((prev) => {
          const seen = new Set(prev.map((l) => l.id));
          return [...prev, ...data.filter((l) => !seen.has(l.id))];
        });
      } else {
        setLogs(data);
      }
      setNextOffset(requestOffset + data.length);
      setHasMore(data.length === AUDIT_PAGE_SIZE);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
      setIsLoadingMore(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (canViewAudit) {
        fetchLogs();
      } else {
        setIsLoading(false);
      }
    }, [canViewAudit])
  );

  const handleLoadMore = () => {
    if (isLoadingMore || !hasMore) return;
    setIsLoadingMore(true);
    fetchLogs(true, nextOffset);
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    fetchLogs();
  };

  return {
    canViewAudit,
    logs,
    isLoading,
    isRefreshing,
    isLoadingMore,
    hasMore,
    handleLoadMore,
    handleRefresh,
  };
}
