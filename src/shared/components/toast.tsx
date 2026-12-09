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
      <div
        aria-live="polite"
        className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-full pointer-events-none px-4"
      >
        <AnimatePresence>
          {toasts.map((toast) => {
            const icons = {
              success: <CheckCircle2 className="w-4 h-4 text-success shrink-0" />,
              error: <XCircle className="w-4 h-4 text-danger shrink-0" />,
              warning: <AlertTriangle className="w-4 h-4 text-warning shrink-0" />,
              info: <Info className="w-4 h-4 text-primary-text shrink-0" />,
            };

            const borders = {
              success: "border-success/30",
              error: "border-danger/30",
              warning: "border-warning/30",
              info: "border-primary/30",
            };

            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.96 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                role={toast.type === "error" ? "alert" : "status"}
                className={`pointer-events-auto p-3.5 bg-surface-elevated border ${borders[toast.type]} rounded-xl shadow-ih-lg flex items-center justify-between gap-3 text-xs text-ink`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {icons[toast.type]}
                  <span className="font-medium leading-snug">{toast.message}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {toast.action && (
                    <button
                      type="button"
                      onClick={() => void runToastAction(toast)}
                      disabled={actionInFlight.current.has(toast.id)}
                      className="rounded-lg px-2 py-1 font-semibold text-primary-text hover:bg-primary/10 motion-fast"
                    >
                      {toast.action.label}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeToast(toast.id)}
                    aria-label="Fechar notificação"
                    className="p-1 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast"
                  >
                    <X className="w-3.5 h-3.5" />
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
