import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";

import { Button, Input } from "./forms.js";

// 7. Modal Dialog Acessível
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  onConfirm?: () => void;
  confirmText?: string;
  confirmVariant?: "primary" | "danger" | "success";
  confirmDisabled?: boolean;
  isLoading?: boolean;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  onConfirm,
  confirmText = "Confirmar",
  confirmVariant = "primary",
  confirmDisabled = false,
  isLoading = false,
  children,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleCloseActiveModal = () => {
      if (!isLoading) onClose();
    };
    window.addEventListener("close-active-modal", handleCloseActiveModal);
    return () => {
      window.removeEventListener("close-active-modal", handleCloseActiveModal);
    };
  }, [isLoading, isOpen, onClose]);

  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusableElements = Array.from(dialog?.querySelectorAll<HTMLElement>(focusableSelector) || []);
    const initialFocus =
      confirmVariant === "danger"
        ? dialog?.querySelector<HTMLElement>("[data-modal-cancel]")
        : focusableElements[0];
    initialFocus?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoading) onClose();
      if (event.key !== "Tab" || !dialog) return;
      const elements = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
      if (!elements.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus();
    };
  }, [confirmVariant, isLoading, isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              if (!isLoading) onClose();
            }}
            className="fixed inset-0 bg-slate-950/75 backdrop-blur-lg"
          />

          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.97, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 10 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            tabIndex={-1}
            className="bg-surface border border-line w-full max-w-lg rounded-2xl overflow-hidden shadow-ih-lg relative z-10 my-8"
          >
            <div className="px-6 py-4 border-b border-line flex justify-between items-center bg-surface-muted/50">
              <h3 className="font-display font-bold text-base text-ink">{title}</h3>
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                aria-label="Fechar diálogo"
                className="w-8 h-8 inline-flex items-center justify-center rounded-[10px] text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 text-sm text-ink-secondary space-y-4 max-h-[75dvh] overflow-y-auto">
              {children}
            </div>

            <div className="px-6 py-4 border-t border-line flex justify-end gap-2.5 bg-surface-muted/40">
              <Button data-modal-cancel variant="secondary" size="sm" onClick={onClose} disabled={isLoading}>
                Cancelar
              </Button>
              {onConfirm && (
                <Button
                  variant={confirmVariant}
                  size="sm"
                  onClick={onConfirm}
                  isLoading={isLoading}
                  disabled={confirmDisabled}
                >
                  {confirmText}
                </Button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export interface ConfirmOptions {
  title: string;
  description: React.ReactNode;
  confirmText: string;
  variant?: "primary" | "danger" | "success";
  requiredText?: string;
  onConfirm?: () => Promise<void>;
}

export function useConfirm() {
  const [request, setRequest] = useState<ConfirmOptions | null>(null);
  const [typedText, setTypedText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const resolver = useRef<((result: boolean) => void) | null>(null);
  const loadingRef = useRef(false);

  const finish = useCallback((result: boolean) => {
    resolver.current?.(result);
    resolver.current = null;
    loadingRef.current = false;
    setIsLoading(false);
    setRequest(null);
    setTypedText("");
    setErrorMessage("");
  }, []);

  const confirm = useCallback((options: ConfirmOptions): Promise<boolean> => {
    if (resolver.current) return Promise.resolve(false);
    setTypedText("");
    setErrorMessage("");
    setRequest(options);
    return new Promise((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const executeConfirm = async () => {
    if (!request || loadingRef.current) return;
    if (request.requiredText && typedText !== request.requiredText) return;
    if (!request.onConfirm) {
      finish(true);
      return;
    }

    loadingRef.current = true;
    setIsLoading(true);
    setErrorMessage("");
    try {
      await request.onConfirm();
      finish(true);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Não foi possível concluir esta ação. Tente novamente."
      );
      loadingRef.current = false;
      setIsLoading(false);
    }
  };

  const dialog = (
    <Modal
      isOpen={!!request}
      onClose={() => finish(false)}
      title={request?.title || "Confirmar ação"}
      onConfirm={executeConfirm}
      confirmText={request?.confirmText}
      confirmVariant={request?.variant}
      confirmDisabled={Boolean(request?.requiredText && typedText !== request.requiredText)}
      isLoading={isLoading}
    >
      <div className="space-y-4">
        <div className="leading-relaxed text-sm text-ink-secondary">{request?.description}</div>
        {request?.requiredText && (
          <Input
            autoComplete="off"
            label={`Digite ${request.requiredText} para confirmar`}
            value={typedText}
            onChange={(event) => setTypedText(event.target.value)}
          />
        )}
        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-xs font-medium text-danger"
          >
            {errorMessage}
          </p>
        )}
      </div>
    </Modal>
  );

  return { confirm, dialog };
}
