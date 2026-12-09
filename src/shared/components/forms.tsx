import { ChevronDown, Loader2 } from "lucide-react";
import React from "react";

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
