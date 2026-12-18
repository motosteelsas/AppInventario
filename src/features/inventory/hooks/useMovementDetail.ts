import { useState, useEffect, useCallback } from "react";
import { useLocalSearchParams } from "expo-router";
import { useAuth } from "@/features/auth/context/AuthContext";
import { hasPermission } from "@/constants/permissions";
import { useFeedback } from "@/context/FeedbackContext";
import {
  inventoryService,
  FullMovementDetail,
} from "@/features/inventory/services/inventoryService";

/**
 * Loads a movement's full immutable detail, computes total cost,
 * and manages reversal/cancellation modal state and submission.
 */
export function useMovementDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { role } = useAuth();
  const { showToast } = useFeedback();

  const [movement, setMovement] = useState<FullMovementDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      setErrorMessage(null);
      const data = await inventoryService.getMovementDetail(id);
      setMovement(data);
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Error al cargar el detalle del movimiento."
      );
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const openCancelModal = () => {
    setCancelReason("");
    setCancelError(null);
    setCancelModalVisible(true);
  };

  const closeCancelModal = () => {
    if (!isCancelling) setCancelModalVisible(false);
  };

  const handleConfirmCancel = async () => {
    if (!movement) return;
    const trimmed = cancelReason.trim();
    if (trimmed.length < 3) {
      setCancelError("Indique un motivo obligatorio de al menos 3 caracteres.");
      return;
    }

    setCancelError(null);
    setIsCancelling(true);
    try {
      const res = await inventoryService.cancelInventoryMovement(
        movement.id,
        trimmed
      );
      setCancelModalVisible(false);
      setCancelReason("");
      showToast(
        `Movimiento #${movement.movement_number} anulado (contramovimiento #${res.reversal_movement_number}).`,
        "success"
      );
      await loadDetail();
    } catch (err: any) {
      setCancelError(err?.message || "No fue posible anular el movimiento.");
    } finally {
      setIsCancelling(false);
    }
  };

  const canCancel =
    hasPermission(role, "inventory:cancel_movement") &&
    movement?.status !== "cancelled";
  const grandTotal = movement
    ? movement.items.reduce((sum, it) => sum + it.total_cost, 0)
    : 0;

  return {
    movement,
    isLoading,
    errorMessage,
    canCancel,
    grandTotal,
    cancelModalVisible,
    cancelReason,
    setCancelReason,
    cancelError,
    isCancelling,
    openCancelModal,
    closeCancelModal,
    handleConfirmCancel,
  };
}
