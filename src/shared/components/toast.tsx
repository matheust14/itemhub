import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// 13. Toast Feedback Manager
export interface ToastItem {
  id: string;
  type: "success" | "error" | "warning" | "info";
  message: string;
  action?: { label: string; onClick: () => void | Promise<void> };
}

interface ToastContextType {
  showToast: (message: string, type?: ToastItem["type"], action?: ToastItem["action"]) => void;
}

const ToastContext = createContext<ToastContextType>({
  showToast: () => {},
});

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef(new Map<string, number>());
  const actionInFlight = useRef(new Set<string>());

  const removeToast = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(id);
    actionInFlight.current.delete(id);
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastItem["type"] = "info", action?: ToastItem["action"]) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message, action }]);

      const timer = window.setTimeout(() => removeToast(id), action ? 8000 : 3500);
      timers.current.set(id, timer);
    },
    [removeToast]
  );

  useEffect(
    () => () => {
      timers.current.forEach((timer) => window.clearTimeout(timer));
      timers.current.clear();
    },
    []
  );

  const runToastAction = useCallback(
    async (toast: ToastItem) => {
      if (!toast.action || actionInFlight.current.has(toast.id)) return;
      actionInFlight.current.add(toast.id);
      try {
        await toast.action.onClick();
        removeToast(toast.id);
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Não foi possível concluir esta ação.", "error");
      } finally {
        actionInFlight.current.delete(toast.id);
      }
    },
    [removeToast, showToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Mobile: acima da bottom navigation; desktop: canto inferior direito */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom,0px))] z-50 flex flex-col gap-2.5 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-auto sm:px-0"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const icons = {
              success: <CheckCircle2 className="w-[18px] h-[18px]" />,
              error: <XCircle className="w-[18px] h-[18px]" />,
              warning: <AlertTriangle className="w-[18px] h-[18px]" />,
              info: <Info className="w-[18px] h-[18px]" />,
            };

            const borders = {
              success: "border-success/30",
              error: "border-danger/30",
              warning: "border-warning/30",
              info: "border-primary/30",
            };

            const chips = {
              success: "bg-success/10 text-success",
              error: "bg-danger/10 text-danger",
              warning: "bg-warning/10 text-warning",
              info: "bg-primary-soft text-primary-text",
            };

            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                role={toast.type === "error" ? "alert" : "status"}
                className={`pointer-events-auto w-full sm:w-[22rem] sm:max-w-[calc(100vw-2.5rem)] p-3.5 bg-surface-elevated border ${borders[toast.type]} rounded-2xl shadow-ih-lg flex items-start gap-3 text-ink`}
              >
                <span
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${chips[toast.type]}`}
                  aria-hidden="true"
                >
                  {icons[toast.type]}
                </span>
                <span className="min-w-0 flex-1 pt-1 text-sm font-medium leading-snug">{toast.message}</span>
                <div className="flex shrink-0 items-center gap-1">
                  {toast.action && (
                    <button
                      type="button"
                      onClick={() => void runToastAction(toast)}
                      disabled={actionInFlight.current.has(toast.id)}
                      className="rounded-lg px-2 py-1 text-xs font-bold text-primary-text hover:bg-primary/10 motion-fast disabled:opacity-50"
                    >
                      {toast.action.label}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeToast(toast.id)}
                    aria-label="Fechar notificação"
                    className="rounded-lg p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
