import { useEffect, useState } from "react";
import { useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import { useFeedback } from "@/context/FeedbackContext";
import {
  ReturnRecord,
  returnService,
} from "@/features/returns/services/returnService";
import { ReturnStatus } from "@/types/database";

/**
 * Loads a single return's full metadata and line items, checks RBAC permissions,
 * and manages status transition confirmations.
 */
export function useReturnDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const { showToast } = useFeedback();

  const [returnRecord, setReturnRecord] = useState<ReturnRecord | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingStatus, setPendingStatus] = useState<ReturnStatus | null>(null);

  const canManage = hasPermission(role, "returns:operate");

  const loadDetail = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const data = await returnService.getReturnDetail(id);
      setReturnRecord(data);
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Error al cargar el detalle de la devolución."
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [id]);

  const confirmStatusUpdate = async () => {
    if (!returnRecord || !pendingStatus) return;
    try {
      setIsUpdating(true);
      setActionError(null);
      await returnService.updateReturnStatus(returnRecord.id, pendingStatus);
      showToast("Estado de la devolución actualizado.", "success");
      setPendingStatus(null);
      await loadDetail();
    } catch (err: any) {
      const msg = err?.message || "No se pudo actualizar el estado.";
      setActionError(msg);
      showToast(msg, "error");
      setPendingStatus(null);
    } finally {
      setIsUpdating(false);
    }
  };

  return {
    returnRecord,
    isLoading,
    isUpdating,
    errorMessage,
    actionError,
    pendingStatus,
    setPendingStatus,
    canManage,
    confirmStatusUpdate,
  };
}
