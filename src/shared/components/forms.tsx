import { AlertCircle, ChevronDown, Loader2, Minus, Plus } from "lucide-react";
import React from "react";

// 1. Botão Refinado com Estados Consistentes
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "success" | "accent" | "outline" | "ghost";
  size?: "xs" | "sm" | "md" | "lg" | "xl";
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
    "inline-flex items-center justify-center gap-2 font-medium rounded-[10px] motion-fast " +
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas " +
    "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none select-none active:scale-[0.985]";

  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "bg-primary hover:bg-primary-hover text-white shadow-ih-xs hover:shadow-ih-sm",
    secondary: "bg-surface-muted hover:bg-surface-subtle text-ink border border-line",
    danger: "bg-danger-solid hover:opacity-90 text-white shadow-ih-xs",
    success: "bg-success-solid hover:opacity-90 text-white shadow-ih-xs",
    accent: "bg-accent/10 text-accent border border-accent/25 hover:bg-accent/15 hover:border-accent/40",
    outline: "bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink border border-line",
    ghost: "bg-transparent hover:bg-surface-muted text-ink-secondary hover:text-ink",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    xs: "h-7 px-2.5 text-xs",
    sm: "h-9 px-3 text-xs",
    md: "h-10 px-4 text-sm",
    lg: "h-11 px-5 text-sm",
    xl: "h-12 px-5 text-[15px]",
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
        <label
          htmlFor={inputId}
          className="block truncate text-[13px] font-medium leading-snug text-ink-secondary"
        >
          {label}
          {props.required && (
            <span className="text-warning" aria-hidden="true">
              {" "}
              *
            </span>
          )}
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
          className={`w-full min-h-[44px] bg-surface-elevated text-ink px-3.5 py-2 border rounded-xl text-sm placeholder:text-ink-muted motion-fast
            hover:border-line-strong focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10
            disabled:opacity-50 disabled:cursor-not-allowed
            ${icon ? "pl-9" : ""} ${rightElement ? "pr-9" : ""}
            ${error ? "border-danger/70 focus:border-danger focus:ring-danger/10" : "border-line"} ${className}`}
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
        <span id={errorId} className="inline-flex items-center gap-1 text-[12px] font-medium text-danger">
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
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
        <label
          htmlFor={selectId}
          className="block truncate text-[13px] font-medium leading-snug text-ink-secondary"
        >
          {label}
          {props.required && (
            <span className="text-warning" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </label>
      )}
      <div className="relative">
        <select
          {...props}
          id={selectId}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={describedBy}
          className={`w-full min-h-[44px] appearance-none bg-surface-elevated text-ink pl-3.5 pr-9 py-2 border rounded-xl text-sm cursor-pointer motion-fast
            hover:border-line-strong focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10
            disabled:opacity-50 disabled:cursor-not-allowed
            ${error ? "border-danger/70 focus:border-danger focus:ring-danger/10" : "border-line"} ${className}`}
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
        <span id={errorId} className="inline-flex items-center gap-1 text-[12px] font-medium text-danger">
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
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
        <label
          htmlFor={textareaId}
          className="block truncate text-[13px] font-medium leading-snug text-ink-secondary"
        >
          {label}
          {props.required && (
            <span className="text-warning" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </label>
      )}
      <textarea
        {...props}
        id={textareaId}
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={describedBy}
        className={`w-full bg-surface-elevated text-ink px-3.5 py-2.5 border rounded-xl text-sm placeholder:text-ink-muted resize-none motion-fast
          hover:border-line-strong focus:outline-none focus:border-primary focus:ring-4 focus:ring-primary/10
          disabled:opacity-50 disabled:cursor-not-allowed
          ${error ? "border-danger/70 focus:border-danger focus:ring-danger/10" : "border-line"} ${className}`}
      />
      {error && (
        <span id={errorId} className="inline-flex items-center gap-1 text-[12px] font-medium text-danger">
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          {error}
        </span>
      )}
    </div>
  );
};

// 5. Field — rótulo + controle customizado + erro (para controles sem Input/Select)
interface FieldProps {
  label?: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}

export const Field: React.FC<FieldProps> = ({ label, required, error, hint, children, className = "" }) => {
  const generatedId = React.useId();
  const errorId = error ? `${generatedId}-error` : undefined;
  const hintId = hint ? `${generatedId}-hint` : undefined;

  return (
    <div className={`flex w-full flex-col gap-1.5 ${className}`}>
      {label && (
        <span className="block truncate text-[13px] font-medium leading-snug text-ink-secondary">
          {label}
          {required && (
            <span className="text-warning" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </span>
      )}
      <div aria-describedby={[errorId, hintId].filter(Boolean).join(" ") || undefined}>{children}</div>
      {hint && !error && (
        <span id={hintId} className="text-ink-muted text-xs">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="inline-flex items-center gap-1 text-[12px] font-medium text-danger">
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          {error}
        </span>
      )}
    </div>
  );
};

// 6. FieldRow — linha de campos com colunas iguais alinhadas no topo
interface FieldRowProps {
  columns?: 1 | 2 | 3;
  children: React.ReactNode;
  className?: string;
}

const FIELD_ROW_COLS: Record<NonNullable<FieldRowProps["columns"]>, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
};

export const FieldRow: React.FC<FieldRowProps> = ({ columns = 2, children, className = "" }) => (
  <div className={`grid items-start gap-3 ${FIELD_ROW_COLS[columns]} ${className}`}>{children}</div>
);

// 7. FormSection — seção de formulário com rótulo em caixa alta e divisória
export const FormSection: React.FC<{ title: string; children: React.ReactNode; className?: string }> = ({
  title,
  children,
  className = "",
}) => (
  <section className={`border-t border-line/70 pt-4 first:border-t-0 first:pt-0 ${className}`}>
    <h4 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted">{title}</h4>
    <div className="mt-3 space-y-3.5">{children}</div>
  </section>
);

// 8. NumberStepper — campo numérico com botões −/+ (alvos de toque ≥44px)
interface NumberStepperProps extends Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  "value" | "onChange" | "type"
> {
  label?: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  error?: string;
  hint?: string;
}

export const NumberStepper: React.FC<NumberStepperProps> = ({
  label,
  value,
  onChange,
  min = 0,
  max = 1_000_000_000,
  error,
  hint,
  disabled,
  className = "",
  id,
  ...props
}) => {
  const generatedId = React.useId();
  const inputId = id || generatedId;
  const errorId = error ? `${inputId}-error` : undefined;
  const hintId = hint ? `${inputId}-hint` : undefined;
  const describedBy = [props["aria-describedby"], errorId, hintId].filter(Boolean).join(" ") || undefined;
  const clamp = (next: number) => Math.min(max, Math.max(min, next));

  return (
    <div className={`flex w-full flex-col gap-1.5 ${className}`}>
      {label && (
        <label
          htmlFor={inputId}
          className="block truncate text-[13px] font-medium leading-snug text-ink-secondary"
        >
          {label}
          {props.required && (
            <span className="text-warning" aria-hidden="true">
              {" "}
              *
            </span>
          )}
        </label>
      )}
      <div
        className={`flex items-stretch overflow-hidden rounded-xl border bg-surface-elevated motion-fast
          hover:border-line-strong focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10
          ${error ? "border-danger/70 focus-within:border-danger focus-within:ring-danger/10" : "border-line"}
          ${disabled ? "opacity-50" : ""}`}
      >
        <button
          type="button"
          aria-label="Diminuir valor"
          disabled={disabled || value <= min}
          onClick={() => onChange(clamp(value - 1))}
          className="flex w-11 shrink-0 items-center justify-center border-r border-line text-ink-secondary motion-fast hover:bg-surface-muted hover:text-ink active:bg-surface-subtle disabled:pointer-events-none disabled:opacity-40"
        >
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          id={inputId}
          type="number"
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={describedBy}
          value={value}
          onChange={(event) => {
            const parsed = Number.parseInt(event.target.value, 10);
            onChange(Number.isNaN(parsed) ? 0 : parsed);
          }}
          className="h-12 min-w-0 flex-1 bg-transparent px-2 text-center text-[15px] font-semibold tabular-nums text-ink focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          {...props}
        />
        <button
          type="button"
          aria-label="Aumentar valor"
          disabled={disabled || value >= max}
          onClick={() => onChange(clamp(value + 1))}
          className="flex w-11 shrink-0 items-center justify-center border-l border-line text-ink-secondary motion-fast hover:bg-surface-muted hover:text-ink active:bg-surface-subtle disabled:pointer-events-none disabled:opacity-40"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {hint && !error && (
        <span id={hintId} className="text-ink-muted text-xs">
          {hint}
        </span>
      )}
      {error && (
        <span id={errorId} className="inline-flex items-center gap-1 text-[12px] font-medium text-danger">
          <AlertCircle className="h-3 w-3 shrink-0" aria-hidden="true" />
          {error}
        </span>
      )}
    </div>
  );
};
