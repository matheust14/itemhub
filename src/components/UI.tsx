import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CheckCircle2, AlertTriangle, XCircle, Info, X, Loader2 } from "lucide-react";
import { useDevice } from "../device/DeviceContext.js";

// 1. Botão Customizado com Animações Suaves
interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'success' | 'accent' | 'outline' | 'ghost';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isLoading?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  children,
  className = "",
  disabled,
  ...props
}) => {
  const baseStyle = "inline-flex items-center justify-center font-medium rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed select-none active:scale-[0.98]";

  const variants = {
    primary: "bg-primary-500 hover:bg-primary-600 active:bg-primary-700 text-white shadow-lg shadow-primary-500/20 hover:shadow-primary-500/30",
    secondary: "bg-dark-700 hover:bg-dark-600 active:bg-dark-800 text-gray-200 border border-dark-600/80 hover:border-dark-500",
    danger: "bg-red-600 hover:bg-red-700 active:bg-red-800 text-white shadow-lg shadow-red-600/20 hover:shadow-red-600/30",
    success: "bg-green-600 hover:bg-green-700 active:bg-green-800 text-white shadow-lg shadow-green-600/20 hover:shadow-green-600/30",
    accent: "bg-dark-800 text-accent-blue border border-accent-blue/40 hover:bg-accent-blue/10 hover:border-accent-blue",
    outline: "bg-transparent border border-dark-600 hover:bg-dark-700/50 text-gray-300 hover:text-white",
    ghost: "bg-transparent hover:bg-dark-700/40 text-gray-400 hover:text-white"
  };

  const sizes = {
    xs: "px-2.5 py-1 text-[11px]",
    sm: "px-3 py-1.5 text-xs",
    md: "px-4 py-2 text-sm",
    lg: "px-5 py-2.5 text-base"
  };

  return (
    <motion.button
      whileHover={{ scale: disabled || isLoading ? 1 : 1.015 }}
      whileTap={{ scale: disabled || isLoading ? 1 : 0.98 }}
      transition={{ duration: 0.15 }}
      className={`${baseStyle} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || isLoading}
      {...(props as any)}
    >
      {isLoading ? (
        <span className="flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span>Aguarde...</span>
        </span>
      ) : (
        children
      )}
    </motion.button>
  );
};

// 2. Campo de Entrada Customizado
interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({ label, error, icon, className = "", id, ...props }) => {
  const generatedId = React.useId();
  const inputId = id || generatedId;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label htmlFor={inputId} className="text-xs font-semibold text-gray-300 tracking-wide">{label}</label>}
      <div className="relative flex items-center">
        {icon && <div className="absolute left-3 text-gray-400 pointer-events-none">{icon}</div>}
        <input
          id={inputId}
          className={`w-full bg-dark-900 text-white px-3.5 py-2 border rounded-xl focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all text-xs font-normal placeholder-gray-500 ${
            icon ? 'pl-9' : ''
          } ${error ? 'border-red-500/80 focus:border-red-500' : 'border-dark-600/80'} ${className}`}
          {...props}
        />
      </div>
      {error && <span className="text-red-400 text-[11px] font-medium">{error}</span>}
    </div>
  );
};

// 3. Select Customizado
interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options?: { value: string; label: string }[];
}

export const Select: React.FC<SelectProps> = ({ label, error, options, children, className = "", ...props }) => {
  const generatedId = React.useId();
  const selectId = props.id || generatedId;
  const errorId = error ? `${selectId}-error` : undefined;
  const describedBy = [props["aria-describedby"], errorId].filter(Boolean).join(" ") || undefined;

  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && <label htmlFor={selectId} className="text-xs font-semibold text-gray-300 tracking-wide">{label}</label>}
      <select
        {...props}
        id={selectId}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={describedBy}
        className={`w-full bg-dark-900 text-white px-3.5 py-2 border rounded-xl focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all text-xs border-dark-600/80 cursor-pointer ${
          error ? 'border-red-500/80' : ''
        } ${className}`}
      >
        {options ? options.map(o => <option key={o.value} value={o.value}>{o.label}</option>) : children}
      </select>
      {error && <span id={errorId} className="text-red-400 text-[11px] font-medium">{error}</span>}
    </div>
  );
};

// 4. Textarea Customizado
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
      {label && <label htmlFor={textareaId} className="text-xs font-semibold text-gray-300 tracking-wide">{label}</label>}
      <textarea
        {...props}
        id={textareaId}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={describedBy}
        className={`w-full bg-dark-900 text-white px-3.5 py-2 border rounded-xl focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition-all text-xs border-dark-600/80 resize-none ${
          error ? 'border-red-500/80' : ''
        } ${className}`}
      />
      {error && <span id={errorId} className="text-red-400 text-[11px] font-medium">{error}</span>}
    </div>
  );
};

// 5. Card Customizado com Animação de Entrada
export const Card: React.FC<{ children: React.ReactNode; className?: string; hoverEffect?: boolean }> = ({
  children,
  className = "",
  hoverEffect = false
}) => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
      className={`bg-dark-800 border border-dark-700/80 rounded-2xl p-5 shadow-xl shadow-black/40 ${
        hoverEffect ? 'hover:border-primary-500/40 hover:shadow-primary-500/5 transition-all duration-200' : ''
      } ${className}`}
    >
      {children}
    </motion.div>
  );
};

// 6. Card Quadrado de Métrica Detalhado
interface MetricSquareCardProps {
  title: string;
  value: number | string;
  unit?: string;
  badgeText?: string;
  badgeVariant?: 'primary' | 'success' | 'warning' | 'danger' | 'accent';
  icon: React.ReactNode;
  subtitle?: string;
  progressPercent?: number;
  onClick?: () => void;
  trendText?: string;
  footerActionText?: string;
}

export const MetricSquareCard: React.FC<MetricSquareCardProps> = ({
  title,
  value,
  unit,
  badgeText,
  badgeVariant = 'primary',
  icon,
  subtitle,
  progressPercent,
  onClick,
  trendText,
  footerActionText = "Ver detalhes →"
}) => {
  const badgeStyles = {
    primary: "bg-primary-500/10 text-primary-400 border-primary-500/20",
    success: "bg-green-500/10 text-green-400 border-green-500/20",
    warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    danger: "bg-red-500/10 text-red-400 border-red-500/20",
    accent: "bg-accent-blue/10 text-accent-blue border-accent-blue/20"
  };

  const iconGlows = {
    primary: "group-hover:bg-primary-500 group-hover:text-white text-primary-400 bg-primary-500/10",
    success: "group-hover:bg-green-500 group-hover:text-white text-green-400 bg-green-500/10",
    warning: "group-hover:bg-yellow-500 group-hover:text-white text-yellow-400 bg-yellow-500/10",
    danger: "group-hover:bg-red-500 group-hover:text-white text-red-400 bg-red-500/10",
    accent: "group-hover:bg-accent-blue group-hover:text-dark-900 text-accent-blue bg-accent-blue/10"
  };

  const progressFills = {
    primary: "bg-primary-500",
    success: "bg-green-500",
    warning: "bg-yellow-500",
    danger: "bg-red-500",
    accent: "bg-accent-blue"
  };

  return (
    <motion.div
      whileHover={{ y: -3, scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.18 }}
      onClick={onClick}
      className={`aspect-square bg-dark-800 border border-dark-700/80 hover:border-primary-500/50 rounded-2xl p-4 shadow-xl shadow-black/40 flex flex-col justify-between transition-all duration-200 group hover:shadow-primary-500/10 relative overflow-hidden select-none ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      {/* Header */}
      <div className="flex justify-between items-start">
        <div className={`p-2.5 rounded-xl transition-all duration-200 ${iconGlows[badgeVariant]}`}>
          {icon}
        </div>
        {badgeText && (
          <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${badgeStyles[badgeVariant]}`}>
            {badgeText}
          </span>
        )}
      </div>

      {/* Main Value & Title */}
      <div className="text-center my-auto">
        <div className="flex items-baseline justify-center gap-1">
          <span className="text-3xl font-black text-white tracking-tight">{value}</span>
          {unit && <span className="text-xs text-gray-400 font-mono">{unit}</span>}
        </div>
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block mt-1">{title}</span>
        {subtitle && <span className="text-[9px] text-gray-500 block mt-0.5">{subtitle}</span>}
      </div>

      {/* Mini Progress Bar or Footer Action */}
      <div className="space-y-1 pt-1 border-t border-dark-700/50">
        {progressPercent !== undefined && (
          <div className="w-full bg-dark-900 rounded-full h-1.5 overflow-hidden">
            <div
              className={`h-full motion-slow rounded-full ${progressFills[badgeVariant]}`}
              style={{
                transform: `scaleX(${Math.min(100, Math.max(0, progressPercent)) / 100})`,
                transformOrigin: "left"
              }}
            />
          </div>
        )}
        <div className="flex justify-between items-center text-[9px] text-gray-500 font-medium">
          {trendText && <span className="text-gray-400">{trendText}</span>}
          <span className="group-hover:text-primary-400 transition-colors ml-auto">{footerActionText}</span>
        </div>
      </div>
    </motion.div>
  );
};

// 7. Modal Dialog com Suporte ao Botão Voltar Inteligente
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  onConfirm?: () => void;
  confirmText?: string;
  confirmVariant?: 'primary' | 'danger' | 'success';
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
  children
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
          transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              if (!isLoading) onClose();
            }}
            className="fixed inset-0 bg-black/75"
          />

          <motion.div
            ref={dialogRef}
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="bg-dark-800 border border-dark-700/90 w-full max-w-lg rounded-2xl overflow-hidden shadow-2xl relative z-10 my-8"
          >
            <div className="px-6 py-4 border-b border-dark-700/80 flex justify-between items-center bg-dark-900/60">
              <h3 className="font-bold text-sm text-gray-100">{title}</h3>
              <button
                onClick={onClose}
                disabled={isLoading}
                aria-label="Fechar diálogo"
                className="p-1 rounded-lg text-gray-400 hover:text-white hover:bg-dark-700 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 text-xs text-gray-300 space-y-4">
              {children}
            </div>

            <div className="px-6 py-3.5 border-t border-dark-700/80 flex justify-end gap-2.5 bg-dark-900/40">
              <Button data-modal-cancel variant="secondary" size="sm" onClick={onClose} disabled={isLoading}>
                Cancelar
              </Button>
              {onConfirm && (
                <Button variant={confirmVariant} size="sm" onClick={onConfirm} isLoading={isLoading} disabled={confirmDisabled}>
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
      setErrorMessage(error instanceof Error
        ? error.message
        : "Não foi possível concluir esta ação. Tente novamente.");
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
        <div className="leading-relaxed">{request?.description}</div>
        {request?.requiredText && (
          <Input
            autoComplete="off"
            label={`Digite ${request.requiredText} para confirmar`}
            value={typedText}
            onChange={(event) => setTypedText(event.target.value)}
          />
        )}
        {errorMessage && (
          <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-red-300">
            {errorMessage}
          </p>
        )}
      </div>
    </Modal>
  );

  return { confirm, dialog };
}

// 8. Custom Badge para Statuses
export const Badge: React.FC<{ status: string }> = ({ status }) => {
  const styles: Record<string, string> = {
    DISPONIVEL: "bg-green-500/10 text-green-400 border border-green-500/20",
    ESTOQUE_BAIXO: "bg-yellow-500/10 text-yellow-400 border border-yellow-500/20",
    INDISPONIVEL: "bg-red-500/10 text-red-400 border border-red-500/20",
    INATIVO: "bg-gray-500/10 text-gray-400 border border-gray-500/20"
  };

  const labels: Record<string, string> = {
    DISPONIVEL: "Disponível",
    ESTOQUE_BAIXO: "Estoque Baixo",
    INDISPONIVEL: "Indisponível",
    INATIVO: "Inativo"
  };

  const icons: Record<string, React.ReactNode> = {
    DISPONIVEL: <CheckCircle2 className="w-3 h-3 text-green-400 inline mr-1" />,
    ESTOQUE_BAIXO: <AlertTriangle className="w-3 h-3 text-yellow-400 inline mr-1" />,
    INDISPONIVEL: <XCircle className="w-3 h-3 text-red-400 inline mr-1" />,
    INATIVO: <Info className="w-3 h-3 text-gray-400 inline mr-1" />
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 text-[10px] font-bold rounded-full ${styles[status] || styles.INATIVO}`}>
      {icons[status]}
      {labels[status] || status}
    </span>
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
    [Number.POSITIVE_INFINITY, "year"]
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
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "?";
}

function compactName(name: string): string {
  const firstName = name.split("@")[0].trim().split(/\s+/)[0] || name;
  return firstName.length > 18 ? `${firstName.slice(0, 17)}…` : firstName;
}

const ActorLine: React.FC<{ name: string; timestamp?: string; prefix: string }> = ({
  name,
  timestamp,
  prefix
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
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-dark-700 text-[8px] font-bold text-gray-300" aria-hidden="true">
        {initials(name)}
      </span>
      <span className="truncate">
        {prefix} <strong className="font-semibold text-gray-300">{displayName}</strong>{" "}
        <time dateTime={timestamp}>{time.label}</time>
      </span>
    </span>
  );
};

export const UserByline: React.FC<{ userName?: string; createdAt?: string }> = ({
  userName,
  createdAt
}) => (
  <ActorLine
    name={userName || "Usuário desconhecido"}
    timestamp={createdAt}
    prefix="Por"
  />
);

export const Attribution: React.FC<AttributionProps> = ({
  createdByName,
  createdAt,
  updatedByName,
  updatedAt
}) => {
  const creator = createdByName || "Usuário desconhecido";
  const editor = updatedByName || "Usuário desconhecido";

  return (
    <div className="space-y-1 text-[10px] leading-relaxed text-gray-500">
      <ActorLine name={creator} timestamp={createdAt} prefix="Criado por" />
      <ActorLine name={editor} timestamp={updatedAt || createdAt} prefix="Última alteração por" />
    </div>
  );
};

// 9. Skeleton Pulse Loader
export const Skeleton: React.FC<{ className?: string }> = ({ className = "h-4 w-full" }) => {
  return (
    <div className={`bg-dark-700/60 animate-pulse rounded-lg ${className}`} />
  );
};

// 10. Toast Feedback Manager
export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  action?: { label: string; onClick: () => void | Promise<void> };
}

interface ToastContextType {
  showToast: (message: string, type?: ToastItem['type'], action?: ToastItem['action']) => void;
}

const ToastContext = createContext<ToastContextType>({
  showToast: () => {}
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
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastItem['type'] = 'info', action?: ToastItem['action']) => {
    const id = `toast_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    setToasts(prev => [...prev, { id, type, message, action }]);

    const timer = window.setTimeout(() => removeToast(id), action ? 8000 : 3500);
    timers.current.set(id, timer);
  }, [removeToast]);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.clear();
  }, []);

  const runToastAction = useCallback(async (toast: ToastItem) => {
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
  }, [removeToast, showToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div aria-live="polite" className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4">
        <AnimatePresence>
          {toasts.map(toast => {
            const icons = {
              success: <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />,
              error: <XCircle className="w-4 h-4 text-red-400 shrink-0" />,
              warning: <AlertTriangle className="w-4 h-4 text-yellow-400 shrink-0" />,
              info: <Info className="w-4 h-4 text-accent-blue shrink-0" />
            };

            const styles = {
              success: "bg-dark-800 border-green-500/30 text-green-300",
              error: "bg-dark-800 border-red-500/30 text-red-300",
              warning: "bg-dark-800 border-yellow-500/30 text-yellow-300",
              info: "bg-dark-800 border-accent-blue/30 text-accent-blue"
            };

            return (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 20, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 20, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                role={toast.type === "error" ? "alert" : "status"}
                className={`pointer-events-auto p-3.5 border rounded-xl shadow-xl flex items-center justify-between gap-3 text-xs ${styles[toast.type]}`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {icons[toast.type]}
                  <span className="font-medium truncate">{toast.message}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {toast.action && (
                    <button
                      onClick={() => void runToastAction(toast)}
                      disabled={actionInFlight.current.has(toast.id)}
                      className="rounded px-1.5 py-1 font-bold text-primary-300 hover:bg-dark-700 hover:text-white"
                    >
                      {toast.action.label}
                    </button>
                  )}
                  <button
                    onClick={() => removeToast(toast.id)}
                    aria-label="Fechar notificação"
                    className="p-1 text-gray-400 hover:text-white transition-colors"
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
