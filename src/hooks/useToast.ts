import { useState, useCallback, useRef, useEffect } from 'react';

export type ToastVariant = 'info' | 'success' | 'error';

export function useToast(durationMs = 3000) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('info');
  const [toastDurationMs, setToastDurationMs] = useState(durationMs);
  const [toastKey, setToastKey] = useState<number>(0);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (msg: string, variant: ToastVariant = 'info') => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      // 에러는 읽을 시간을 벌어 5초 유지한다 (일반 토스트 3s).
      const effectiveDuration = variant === 'error' ? Math.max(durationMs, 5000) : durationMs;
      setToastMessage(msg);
      setToastVariant(variant);
      setToastDurationMs(effectiveDuration);
      setToastKey((prev) => prev + 1);
      timerRef.current = window.setTimeout(() => {
        setToastMessage(null);
        timerRef.current = null;
      }, effectiveDuration);
    },
    [durationMs]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  return {
    toastMessage,
    toastVariant,
    toastDurationMs,
    toastKey,
    showToast,
  };
}
