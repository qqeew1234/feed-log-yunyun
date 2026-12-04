import { useState, useCallback, useRef, useEffect } from 'react';

export type ToastVariant = 'info' | 'success' | 'error';

export function useToast(durationMs = 2400) {
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<ToastVariant>('info');
  const [toastKey, setToastKey] = useState<number>(0);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback(
    (msg: string, variant: ToastVariant = 'info') => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      setToastMessage(msg);
      setToastVariant(variant);
      setToastKey((prev) => prev + 1);
      timerRef.current = window.setTimeout(() => {
        setToastMessage(null);
        timerRef.current = null;
      }, durationMs);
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
    toastKey,
    showToast,
  };
}
