import { AnimatePresence, motion, useDragControls, useReducedMotion } from "framer-motion";
import { AlertTriangle, Check, CheckCircle2, Info, type LucideIcon, Trash2, X } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";

import { Button, type ButtonProps, Input } from "./forms.js";

// Design tokens de tom para ícone do cabeçalho (fundo translúcido + ícone na cor do tom)
export type ModalTone = "primary" | "success" | "warning" | "danger" | "accent";
export type ModalLayout = "default" | "confirm";
export type ModalSize = "sm" | "md" | "lg" | "xl";

const TONE_BADGE: Record<ModalTone, string> = {
  primary: "bg-primary-soft text-primary-text",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  accent: "bg-accent-soft text-accent",
};

const TONE_FROM_VARIANT: Record<string, ModalTone> = {
  primary: "primary",
  secondary: "primary",
  outline: "primary",
  ghost: "primary",
  success: "success",
  warning: "warning",
  danger: "danger",
  accent: "accent",
};

const CONFIRM_ICON: Record<string, LucideIcon> = {
  primary: Check,
  secondary: Check,
  outline: Check,
  ghost: Check,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: Trash2,
  accent: Info,
};

const MODAL_SIZE: Record<ModalSize, string> = {
  sm: "sm:max-w-[440px]",
  md: "sm:max-w-[560px]",
  lg: "sm:max-w-[640px]",
  xl: "sm:max-w-[880px]",
};

// Bottom sheet: o painel sobe de baixo em todas as telas (mobile full-width,
// desktop centralizado com largura máxima). Apenas transform/opacity são animados.
const SHEET_EASE = [0.32, 0.72, 0, 1] as const;
const SHEET_ENTER_S = 0.32;
const SHEET_EXIT_S = 0.22;
const OVERLAY_ENTER_S = 0.25;
const OVERLAY_EXIT_S = 0.2;
const DRAG_CLOSE_RATIO = 0.3;
const DRAG_CLOSE_VELOCITY = 600;

// z-index monotônico: modais empilhados sempre ficam acima dos anteriores.
let nextModalZIndex = 50;

// Header fixo do modal (usado internamente; exportado para composições customizadas)
export const ModalHeader: React.FC<{
  title: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  tone?: ModalTone;
  onClose: () => void;
  closeDisabled?: boolean;
  titleId?: string;
  layout?: ModalLayout;
  shadowed?: boolean;
}> = ({
  title,
  description,
  icon: Icon,
  tone = "primary",
  onClose,
  closeDisabled,
  titleId,
  layout = "default",
  shadowed,
}) => {
  const closeButton = (
    <button
      type="button"
      onClick={onClose}
      disabled={closeDisabled}
      aria-label="Fechar diálogo"
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-muted motion-fast hover:bg-surface-muted hover:text-ink disabled:pointer-events-none disabled:opacity-50 ${
        layout === "confirm" ? "absolute right-4 top-4" : ""
      }`}
    >
      <X className="h-4 w-4" aria-hidden="true" />
    </button>
  );

  if (layout === "confirm") {
    return (
      <header className="relative px-6 pb-4 pt-7 text-center sm:px-8">
        {closeButton}
        {Icon && (
          <div
            className={`mx-auto mb-3.5 flex h-14 w-14 items-center justify-center rounded-full ${TONE_BADGE[tone]}`}
          >
            <Icon className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
        <h3 id={titleId} className="text-lg font-semibold leading-snug text-ink">
          {title}
        </h3>
        {description && (
          <div className="mt-1.5 text-[13px] leading-relaxed text-ink-secondary">{description}</div>
        )}
      </header>
    );
  }

  return (
    <header
      className={`flex items-center gap-3 border-b border-line px-5 py-3.5 sm:px-6 ${
        shadowed ? "shadow-[0_14px_24px_-18px_rgba(2,6,23,0.55)]" : ""
      } transition-shadow duration-150`}
    >
      {Icon && (
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONE_BADGE[tone]}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <h3 id={titleId} className="truncate text-[17px] font-semibold leading-snug text-ink">
          {title}
        </h3>
        {description && <div className="truncate text-[13px] text-ink-secondary">{description}</div>}
      </div>
      {closeButton}
    </header>
  );
};

// Corpo rolável do modal (única área que rola; exportado para composições customizadas)
export const ModalBody: React.FC<{
  children: React.ReactNode;
  bodyRef?: React.Ref<HTMLDivElement>;
  onScroll?: React.UIEventHandler<HTMLDivElement>;
  className?: string;
}> = ({ children, bodyRef, onScroll, className = "" }) => (
  <div
    ref={bodyRef}
    onScroll={onScroll}
    className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6 ${className}`}
  >
    {children}
  </div>
);

// Rodapé fixo do modal (sticky visual: fora da área rolável; exportado para composições)
export const ModalFooter: React.FC<{
  children: React.ReactNode;
  shadowed?: boolean;
  className?: string;
}> = ({ children, shadowed, className = "" }) => (
  <div
    className={`border-t border-line px-5 pb-[calc(16px_+_env(safe-area-inset-bottom,0px))] pt-3.5 sm:px-6 ${
      shadowed ? "shadow-[0_-14px_24px_-18px_rgba(2,6,23,0.55)]" : ""
    } transition-shadow duration-150 ${className}`}
  >
    {children}
  </div>
);

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: React.ReactNode;
  icon?: LucideIcon;
  tone?: ModalTone;
  layout?: ModalLayout;
  onConfirm?: () => void;
  confirmText?: string;
  confirmVariant?: ButtonProps["variant"];
  confirmDisabled?: boolean;
  isLoading?: boolean;
  /** Substitui o rodapé padrão (Cancelar + confirmar). `null` remove o rodapé. */
  footer?: React.ReactNode;
  size?: ModalSize;
  /** Eventos de hover no painel (ex.: pausar auto-close). */
  onPanelMouseEnter?: React.MouseEventHandler<HTMLDivElement>;
  onPanelMouseLeave?: React.MouseEventHandler<HTMLDivElement>;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  description,
  icon,
  tone,
  layout = "default",
  onConfirm,
  confirmText = "Confirmar",
  confirmVariant = "primary",
  confirmDisabled = false,
  isLoading = false,
  footer,
  size = "md",
  onPanelMouseEnter,
  onPanelMouseLeave,
  children,
}) => {
  const reducedMotion = useReducedMotion();
  const dragControls = useDragControls();
  const titleId = React.useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [scrollState, setScrollState] = useState({ top: false, scrollable: false });
  const [zIndex, setZIndex] = useState(50);

  // Modais empilhados recebem z-index crescente na ordem de abertura.
  useEffect(() => {
    if (!isOpen) return;
    setZIndex(nextModalZIndex);
    nextModalZIndex += 10;
  }, [isOpen]);

  const resolvedTone: ModalTone = tone ?? TONE_FROM_VARIANT[confirmVariant] ?? "primary";
  const ConfirmIcon = CONFIRM_ICON[confirmVariant] ?? Check;

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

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
    setScrollState({ top: false, scrollable: false });
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    const focusableSelector =
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const focusableElements = Array.from(dialog?.querySelectorAll<HTMLElement>(focusableSelector) || []);
    // Foco inicial: confirmações destrutivas vão para "Cancelar"; formulários vão
    // para o primeiro campo; demais casos, primeiro elemento focável.
    const firstField = dialog?.querySelector<HTMLElement>(
      'input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled])'
    );
    const initialFocus =
      confirmVariant === "danger" && layout === "confirm"
        ? dialog?.querySelector<HTMLElement>("[data-modal-cancel]")
        : (firstField ?? focusableElements[0]);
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
  }, [confirmVariant, isLoading, isOpen, layout, onClose]);

  const handleBodyScroll = (event: React.UIEvent<HTMLDivElement>) => {
    const el = event.currentTarget;
    setScrollState({
      top: el.scrollTop > 4,
      scrollable: el.scrollHeight > el.clientHeight + 4,
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    const frame = requestAnimationFrame(() => {
      const el = bodyRef.current;
      if (el) {
        setScrollState({
          top: el.scrollTop > 4,
          scrollable: el.scrollHeight > el.clientHeight + 4,
        });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [isOpen, children]);

  const panelMotion = reducedMotion
    ? {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0, transition: { duration: 0.15 } },
        transition: { duration: 0.15 },
      }
    : {
        initial: { y: "100%" },
        animate: { y: 0 },
        exit: {
          y: "100%",
          transition: { duration: SHEET_EXIT_S, ease: SHEET_EASE },
        },
        transition: { duration: SHEET_ENTER_S, ease: SHEET_EASE },
      };

  const footerShadowed = scrollState.scrollable;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{
            opacity: 0,
            transition: { duration: reducedMotion ? 0.15 : OVERLAY_EXIT_S, ease: [0.4, 0, 0.2, 1] },
          }}
          transition={{
            duration: reducedMotion ? 0.15 : OVERLAY_ENTER_S,
            ease: [0.4, 0, 0.2, 1],
          }}
          className="fixed inset-0 z-50 flex items-end justify-center"
          style={{ zIndex }}
        >
          <div
            onClick={() => {
              if (!isLoading) onClose();
            }}
            className="absolute inset-0 bg-black/45"
          />

          <motion.div
            ref={dialogRef}
            {...panelMotion}
            drag={isLoading ? false : "y"}
            dragListener={false}
            dragControls={dragControls}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.5 }}
            dragMomentum={false}
            onDragEnd={(_, info) => {
              if (isLoading) return;
              const height = dialogRef.current?.offsetHeight ?? 0;
              if (info.offset.y > height * DRAG_CLOSE_RATIO || info.velocity.y > DRAG_CLOSE_VELOCITY) {
                onClose();
              }
            }}
            onMouseEnter={onPanelMouseEnter}
            onMouseLeave={onPanelMouseLeave}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={`relative z-10 flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-[20px] border border-line bg-surface shadow-[0_-8px_30px_rgba(0,0,0,0.15)] ${MODAL_SIZE[size]}`}
          >
            <div
              onPointerDown={(event) => {
                if (!isLoading) dragControls.start(event);
              }}
              className="flex cursor-grab touch-none items-center justify-center pb-1 pt-2.5 active:cursor-grabbing"
              aria-hidden="true"
            >
              <div className="h-1 w-10 rounded-full bg-ink-muted/40" />
            </div>

            <div
              onPointerDown={(event) => {
                if (isLoading || (event.target as HTMLElement).closest("button")) return;
                dragControls.start(event);
              }}
              className="touch-none"
            >
              <ModalHeader
                title={title}
                description={description}
                icon={icon}
                tone={resolvedTone}
                onClose={onClose}
                closeDisabled={isLoading}
                titleId={titleId}
                layout={layout}
                shadowed={layout === "default" && scrollState.top}
              />
            </div>

            <ModalBody bodyRef={bodyRef} onScroll={handleBodyScroll}>
              {children}
            </ModalBody>

            {footer !== null && (
              <ModalFooter shadowed={footerShadowed}>
                {footer === undefined ? (
                  onConfirm ? (
                    <div className="grid grid-cols-2 gap-2.5">
                      <Button
                        variant="secondary"
                        size="xl"
                        data-modal-cancel
                        onClick={onClose}
                        disabled={isLoading}
                      >
                        Cancelar
                      </Button>
                      <Button
                        variant={confirmVariant}
                        size="xl"
                        onClick={onConfirm}
                        isLoading={isLoading}
                        disabled={confirmDisabled}
                      >
                        <ConfirmIcon className="h-4 w-4" aria-hidden="true" />
                        {confirmText}
                      </Button>
                    </div>
                  ) : (
                    <Button
                      variant="primary"
                      size="xl"
                      className="w-full"
                      onClick={onClose}
                      disabled={isLoading}
                    >
                      Fechar
                    </Button>
                  )
                ) : (
                  footer
                )}
              </ModalFooter>
            )}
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

  const variant = request?.variant ?? "primary";
  const dialog = (
    <Modal
      isOpen={!!request}
      onClose={() => finish(false)}
      title={request?.title || "Confirmar ação"}
      description={request?.description}
      icon={CONFIRM_ICON[variant]}
      tone={TONE_FROM_VARIANT[variant]}
      layout="confirm"
      onConfirm={executeConfirm}
      confirmText={request?.confirmText}
      confirmVariant={variant}
      confirmDisabled={Boolean(request?.requiredText && typedText !== request.requiredText)}
      isLoading={isLoading}
    >
      <div className="space-y-4">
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
