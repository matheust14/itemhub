import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Inbox,
  Info,
  Loader2,
  Moon,
  Sun,
  X,
  XCircle,
} from "lucide-react";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { useTheme } from "../contexts/ThemeContext.js";
import { useDevice } from "../device/DeviceContext.js";

// 1. Botão Refinado com Estados Consistentes
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "success" | "accent" | "outline" | "ghost";
  size?: "xs" | "sm" | "md" | "lg";
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = "primary",
  size = "md",
  isLoading = false,
  children,
  className = "",
  disabled,
  type = "button",
  ...props
}) => {
  const baseStyle =
    "inline-flex items-center justify-center gap-2 font-medium rounded-xl motion-fast " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas " +
    "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none select-none active:scale-[0.985]";

  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "bg-primary hover:bg-primary-hover text-white shadow-ih-xs hover:shadow-ih-sm",
    secondary:
      "bg-surface-muted hover:bg-surface-subtle text-ink border border-line hover:border-line-strong",
    danger: "bg-danger-solid hover:opacity-90 text-white shadow-ih-xs",
    success: "bg-success-solid hover:opacity-90 text-white shadow-ih-xs",
    accent: "bg-accent/10 text-accent border border-accent/25 hover:bg-accent/15 hover:border-accent/40",
    outline:
      "bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink border border-line hover:border-line-strong",
    ghost: "bg-transparent hover:bg-surface-muted text-ink-secondary hover:text-ink",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    xs: "h-7 px-2.5 text-xs",
    sm: "h-9 px-3 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-5 text-sm",
  };

  return (
    <button
      type={type}
      className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <span className="inline-flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
          <span>Aguarde...</span>
        </span>
      ) : (
        children
      )}
    </button>
  );
};

// 2. Campo de Entrada Unificado
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: React.ReactNode;
  rightElement?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  hint,
  icon,
  rightElement,
  className = "",
  id,
  ...props
}) => {
  const generatedId = React.useId();
  const inputId = id || generatedId;
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const describedBy = [props["aria-describedby"], errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={inputId} className="text-xs font-medium text-ink-secondary">
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {icon && (
          <div className="absolute left-3 text-ink-muted pointer-events-none flex items-center">{icon}</div>
        )}
        <input
          id={inputId}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={describedBy}
          className={`w-full min-h-[40px] bg-surface text-ink px-3.5 py-2 border rounded-xl text-sm placeholder:text-ink-muted motion-fast
            hover:border-line-strong focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15
            disabled:opacity-50 disabled:cursor-not-allowed
            ${icon ? "pl-9" : ""} ${rightElement ? "pr-9" : ""}
            ${error ? "border-danger/70 focus:border-danger focus:ring-danger/15" : "border-line"} ${className}`}
          {...props}
        />
        {rightElement && <div className="absolute right-2.5 flex items-center">{rightElement}</div>}
      </div>
      {hint && !error && (
        <span id={hintId} className="text-ink-muted text-xs">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="text-danger text-xs font-medium">
          {error}
        </span>
      )}
    </div>
  );
};

// 3. Select Unificado
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options?: { value: string; label: string }[];
}

export const Select: React.FC<SelectProps> = ({
  label,
  error,
  options,
  children,
  className = "",
  ...props
}) => {
  const generatedId = React.useId();
  const selectId = props.id || generatedId;
  const errorId = error ? `${selectId}-error` : undefined;
  const describedBy = [props["aria-describedby"], errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={selectId} className="text-xs font-medium text-ink-secondary">
          {label}
        </label>
      )}
      <div className="relative">
        <select
          {...props}
          id={selectId}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={describedBy}
          className={`w-full min-h-[40px] appearance-none bg-surface text-ink pl-3.5 pr-9 py-2 border rounded-xl text-sm cursor-pointer motion-fast
            hover:border-line-strong focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15
            disabled:opacity-50 disabled:cursor-not-allowed
            ${error ? "border-danger/70 focus:border-danger focus:ring-danger/15" : "border-line"} ${className}`}
        >
          {options
            ? options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown
          className="w-4 h-4 text-ink-muted pointer-events-none absolute right-3 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
      </div>
      {error && (
        <span id={errorId} className="text-danger text-xs font-medium">
          {error}
        </span>
      )}
    </div>
  );
};

// 4. Textarea Unificado
interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea: React.FC<TextareaProps> = ({ label, error, className = "", id, ...props }) => {
  const generatedId = React.useId();
  const textareaId = id || generatedId;
  const errorId = error ? `${textareaId}-error` : undefined;
  const describedBy = [props["aria-describedby"], errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={textareaId} className="text-xs font-medium text-ink-secondary">
          {label}
        </label>
      )}
      <textarea
        {...props}
        id={textareaId}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={describedBy}
        className={`w-full bg-surface text-ink px-3.5 py-2.5 border rounded-xl text-sm placeholder:text-ink-muted resize-none motion-fast
          hover:border-line-strong focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15
          disabled:opacity-50 disabled:cursor-not-allowed
          ${error ? "border-danger/70 focus:border-danger focus:ring-danger/15" : "border-line"} ${className}`}
      />
      {error && (
        <span id={errorId} className="text-danger text-xs font-medium">
          {error}
        </span>
      )}
    </div>
  );
};

// 5. Card Superfície Limpa
export const Card: React.FC<{ children: React.ReactNode; className?: string; hoverEffect?: boolean }> = ({
  children,
  className = "",
  hoverEffect = false,
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={`bg-surface border border-line rounded-2xl p-5 sm:p-6 shadow-ih-sm ${
        hoverEffect ? "hover:border-line-strong hover:shadow-ih-md motion-base" : ""
      } ${className}`}
    >
      {children}
    </motion.div>
  );
};

// 6. Card de Métrica Editorial (Dashboard KPI)
interface MetricSquareCardProps {
  title: string;
  value: number | string;
  unit?: string;
  badgeText?: string;
  badgeVariant?: "primary" | "success" | "warning" | "danger" | "accent";
  icon: React.ReactNode;
  subtitle?: string;
  progressPercent?: number;
  onClick: () => void;
  trendText?: string;
  footerActionText?: string;
}

export const MetricSquareCard: React.FC<MetricSquareCardProps> = ({
  title,
  value,
  unit,
  badgeText,
  badgeVariant = "primary",
  icon,
  subtitle,
  progressPercent,
  onClick,
  trendText,
  footerActionText = "Ver detalhes →",
}) => {
  const badgeStyles: Record<NonNullable<MetricSquareCardProps["badgeVariant"]>, string> = {
    primary: "bg-primary/10 text-primary-text border-primary/20",
    success: "bg-success/10 text-success border-success/20",
    warning: "bg-warning/10 text-warning border-warning/20",
    danger: "bg-danger/10 text-danger border-danger/20",
    accent: "bg-accent/10 text-accent border-accent/20",
  };

  const iconTones: Record<NonNullable<MetricSquareCardProps["badgeVariant"]>, string> = {
    primary: "bg-primary/10 text-primary-text group-hover:bg-primary group-hover:text-white",
    success: "bg-success/10 text-success group-hover:bg-success-solid group-hover:text-white",
    warning: "bg-warning/10 text-warning group-hover:bg-warning-solid group-hover:text-white",
    danger: "bg-danger/10 text-danger group-hover:bg-danger-solid group-hover:text-white",
    accent: "bg-accent/10 text-accent group-hover:bg-accent group-hover:text-white",
  };

  const progressFills: Record<NonNullable<MetricSquareCardProps["badgeVariant"]>, string> = {
    primary: "bg-primary",
    success: "bg-success-solid",
    warning: "bg-warning-solid",
    danger: "bg-danger-solid",
    accent: "bg-accent",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full min-h-[44px] text-left bg-surface border border-line rounded-2xl p-4 sm:p-5 shadow-ih-sm flex flex-col justify-between gap-4 motion-base group relative overflow-hidden select-none cursor-pointer touch-manipulation hover:border-line-strong hover:shadow-ih-md hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
    >
      <div className="flex items-center justify-between gap-2">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 motion-fast ${iconTones[badgeVariant]}`}
        >
          {icon}
        </div>
        {badgeText && (
          <span
            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border tracking-wide ${badgeStyles[badgeVariant]}`}
          >
            {badgeText}
          </span>
        )}
      </div>

      <div>
        <span className="text-xs font-medium text-ink-secondary block">{title}</span>
        <div className="flex items-baseline gap-1.5 mt-1">
          <span className="text-2xl sm:text-[28px] font-display font-bold text-ink tracking-tight tabular-nums leading-none">
            {typeof value === "number" ? value.toLocaleString("pt-BR") : value}
          </span>
          {unit && <span className="text-xs text-ink-muted font-medium">{unit}</span>}
        </div>
        {subtitle && <span className="text-xs text-ink-muted block mt-1">{subtitle}</span>}
      </div>

      <div className="space-y-2 pt-3 border-t border-line">
        {progressPercent !== undefined && (
          <div className="w-full bg-surface-muted rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full motion-slow rounded-full ${progressFills[badgeVariant]}`}
              style={{
                transform: `scaleX(${Math.min(100, Math.max(0, progressPercent)) / 100})`,
                transformOrigin: "left",
              }}
            />
          </div>
        )}
        <div className="flex justify-between items-center text-[11px] text-ink-muted">
          {trendText && <span className="text-ink-secondary font-medium tabular-nums">{trendText}</span>}
          <span className="group-hover:text-primary-text font-medium motion-fast ml-auto">
            {footerActionText}
          </span>
        </div>
      </div>
    </button>
  );
};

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
    if (isOpen && confirmVariant === "danger") {
      dialogRef.current?.querySelector<HTMLButtonElement>("[data-modal-cancel]")?.focus();
    }
  }, [confirmVariant, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoading) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isLoading, isOpen, onClose]);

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
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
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
            className="bg-surface border border-line w-full max-w-lg rounded-2xl overflow-hidden shadow-ih-lg relative z-10 my-8"
          >
            <div className="px-6 py-4 border-b border-line flex justify-between items-center bg-surface-muted/50">
              <h3 className="font-display font-bold text-base text-ink">{title}</h3>
              <button
                type="button"
                onClick={onClose}
                disabled={isLoading}
                aria-label="Fechar diálogo"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast"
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

// 8. Badge Semântico Dessaturado
export const Badge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    DISPONIVEL: "bg-success/10 text-success border-success/20",
    ESTOQUE_BAIXO: "bg-warning/10 text-warning border-warning/20",
    INDISPONIVEL: "bg-danger/10 text-danger border-danger/20",
    INATIVO: "bg-surface-muted text-ink-muted border-line",
  };

  const dots: Record<string, string> = {
    DISPONIVEL: "bg-success-solid",
    ESTOQUE_BAIXO: "bg-warning-solid",
    INDISPONIVEL: "bg-danger-solid",
    INATIVO: "bg-ink-muted",
  };

  const labels: Record<string, string> = {
    DISPONIVEL: "Disponível",
    ESTOQUE_BAIXO: "Estoque baixo",
    INDISPONIVEL: "Indisponível",
    INATIVO: "Inativo",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border whitespace-nowrap ${styles[status] || styles.INATIVO}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full shrink-0 ${dots[status] || dots.INATIVO}`}
        aria-hidden="true"
      />
      {labels[status] || status}
    </span>
  );
};

// 9. Tabs Acessíveis
interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className = "",
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 rounded-xl bg-surface-muted p-1 border border-line ${className}`}
    >
      {items.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium motion-fast ${
              active
                ? "bg-surface text-ink shadow-ih-xs border border-line"
                : "text-ink-secondary hover:text-ink border border-transparent"
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`tabular-nums text-[11px] px-1.5 py-0.5 rounded-full ${active ? "bg-primary/10 text-primary-text" : "text-ink-muted"}`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// 10. Estado Vazio Refinado
export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ icon, title, description, action, className = "" }) => (
  <div
    className={`flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-line-strong bg-surface-muted/30 ${className}`}
  >
    <div className="w-11 h-11 rounded-xl bg-surface-muted border border-line flex items-center justify-center text-ink-muted mb-3">
      {icon || <Inbox className="w-5 h-5" />}
    </div>
    <p className="text-sm font-semibold text-ink">{title}</p>
    {description && <p className="text-xs text-ink-secondary mt-1 max-w-sm leading-relaxed">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

// 11. Alternador de Tema (Claro / Escuro)
export const ThemeToggle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Mudar para modo claro" : "Mudar para modo escuro"}
      title={isDark ? "Modo claro" : "Modo escuro"}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink motion-fast ${
        compact ? "w-10 h-10" : "h-9 px-3 text-xs font-medium"
      }`}
    >
      {isDark ? <Sun className="w-4 h-4 text-warning" /> : <Moon className="w-4 h-4 text-primary-text" />}
      {!compact && <span>{isDark ? "Claro" : "Escuro"}</span>}
    </button>
  );
};

interface AttributionProps {
  createdByName?: string;
  createdAt?: string;
  updatedByName?: string;
  updatedAt?: string;
}

function relativeTime(value?: string): { label: string; fullDate: string } {
  if (!value) return { label: "data não informada", fullDate: "Data não informada" };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { label: "data não informada", fullDate: "Data não informada" };

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const intervals: Array<[number, Intl.RelativeTimeFormatUnit]> = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [7, "day"],
    [4.345, "week"],
    [12, "month"],
    [Number.POSITIVE_INFINITY, "year"],
  ];
  let valueInUnit = seconds;
  let unit: Intl.RelativeTimeFormatUnit = "second";
  for (const [divisor, currentUnit] of intervals) {
    if (Math.abs(valueInUnit) < divisor) {
      unit = currentUnit;
      break;
    }
    valueInUnit = Math.round(valueInUnit / divisor);
    unit = currentUnit;
  }
  const label = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" }).format(valueInUnit, unit);
  return { label, fullDate: date.toLocaleString("pt-BR") };
}

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || "")
      .join("")
      .toUpperCase() || "?"
  );
}

function compactName(name: string): string {
  const firstName = name.split("@")[0].trim().split(/\s+/)[0] || name;
  return firstName.length > 18 ? `${firstName.slice(0, 17)}…` : firstName;
}

const ActorLine: React.FC<{ name: string; timestamp?: string; prefix: string }> = ({
  name,
  timestamp,
  prefix,
}) => {
  const { isCompact } = useDevice();
  const time = relativeTime(timestamp);
  const displayName = isCompact ? compactName(name) : name;

  return (
    <span
      className="flex min-w-0 items-center gap-1.5"
      title={`${name} · ${time.fullDate}`}
      aria-label={`${prefix} ${name} em ${time.fullDate}`}
    >
      <span
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-muted border border-line text-[9px] font-semibold text-ink-secondary"
        aria-hidden="true"
      >
        {initials(name)}
      </span>
      <span className="truncate">
        {prefix} <strong className="font-medium text-ink-secondary">{displayName}</strong>{" "}
        <time dateTime={timestamp}>{time.label}</time>
      </span>
    </span>
  );
};

export const UserByline: React.FC<{ userName?: string; createdAt?: string }> = ({ userName, createdAt }) => (
  <ActorLine name={userName || "Usuário desconhecido"} timestamp={createdAt} prefix="Por" />
);

export const Attribution: React.FC<AttributionProps> = ({
  createdByName,
  createdAt,
  updatedByName,
  updatedAt,
}) => {
  const creator = createdByName || "Usuário desconhecido";
  const editor = updatedByName || "Usuário desconhecido";

  return (
    <div className="space-y-1 text-[11px] leading-relaxed text-ink-muted">
      <ActorLine name={creator} timestamp={createdAt} prefix="Criado por" />
      <ActorLine name={editor} timestamp={updatedAt || createdAt} prefix="Atualizado por" />
    </div>
  );
};

// 12. Skeleton Loaders Refinados
export const Skeleton: React.FC<{ className?: string }> = ({ className = "h-4 w-full" }) => {
  return <div className={`ih-skeleton rounded-lg ${className}`} aria-hidden="true" />;
};

export const TableSkeleton: React.FC<{ rows?: number; columns?: number }> = ({ rows = 5, columns = 5 }) => (
  <div className="rounded-2xl border border-line bg-surface overflow-hidden" aria-label="Carregando tabela">
    <div
      className="bg-surface-muted/70 border-b border-line px-4 py-3 grid gap-4"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: columns }, (_, i) => (
        <Skeleton key={i} className="h-3 w-20" />
      ))}
    </div>
    <div className="divide-y divide-line">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div
          key={rowIndex}
          className="px-4 py-3.5 grid gap-4 items-center"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }, (_, colIndex) => (
            <Skeleton
              key={colIndex}
              className={`h-3.5 ${colIndex === 0 ? "w-24" : colIndex === 1 ? "w-4/5" : "w-16"}`}
            />
          ))}
        </div>
      ))}
    </div>
  </div>
);

export const CardGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-label="Carregando itens">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="rounded-2xl border border-line bg-surface p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
        <div className="pt-3 border-t border-line flex justify-between items-center">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);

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
