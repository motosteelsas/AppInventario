import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react-native";

export type FeedbackType = "success" | "error" | "info";

interface FeedbackState {
  message: string;
  type: FeedbackType;
}

interface FeedbackContextValue {
  showToast: (message: string, type?: FeedbackType) => void;
}

const FeedbackContext = createContext<FeedbackContextValue>({
  showToast: () => {},
});

/**
 * Proveedor global de notificaciones toast multiplataforma (Web, iOS, Android).
 */
export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<FeedbackState | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const showToast = useCallback((message: string, type: FeedbackType = "success") => {
    clearTimer();
    setToast({ message, type });
    timerRef.current = setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 3500);
  }, []);

  const palette =
    toast?.type === "error"
      ? { box: "bg-red-950 border-red-700", icon: "#FCA5A5", text: "text-red-100" }
      : toast?.type === "info"
      ? { box: "bg-neutral-900 border-neutral-700", icon: "#EAD32D", text: "text-white" }
      : { box: "bg-emerald-950 border-emerald-700", icon: "#34D399", text: "text-emerald-50" };

  return (
    <FeedbackContext.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <View
          style={{ pointerEvents: "box-none" }}
          className="absolute bottom-20 md:bottom-6 left-0 right-0 items-center px-4 z-50"
        >
          <View
            testID="global-feedback-toast"
            className={`w-full max-w-md flex-row items-center px-4 py-3 rounded-2xl border shadow-lg ${palette.box}`}
          >
            {toast.type === "error" ? (
              <AlertCircle size={18} color={palette.icon} />
            ) : toast.type === "info" ? (
              <Info size={18} color={palette.icon} />
            ) : (
              <CheckCircle2 size={18} color={palette.icon} />
            )}
            <Text className={`flex-1 text-xs font-bold mx-2.5 ${palette.text}`}>
              {toast.message}
            </Text>
            <TouchableOpacity
              onPress={() => {
                clearTimer();
                setToast(null);
              }}
              accessibilityLabel="Cerrar notificación"
            >
              <X size={16} color="#9CA3AF" />
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </FeedbackContext.Provider>
  );
}

/** Hook para mostrar confirmaciones breves y errores en pantalla. */
export function useFeedback(): FeedbackContextValue {
  return useContext(FeedbackContext);
}
