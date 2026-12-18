import { useCallback, useEffect, useRef } from "react";

/**
 * Schedules debounced invocations while exposing immediate cancellation
 * so empty-input clears and resets can execute without delay.
 */
export function useDebouncedScheduler(delayMs = 280) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const schedule = useCallback(
    (task: () => void) => {
      cancel();
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        task();
      }, delayMs);
    },
    [cancel, delayMs]
  );

  useEffect(() => cancel, [cancel]);

  return { schedule, cancel };
}
