import { AnimatePresence, motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { MoreHorizontal, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

export interface OverflowAction {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  /** Ícone da seção exibido em um quadrado com leve gradiente na cor primária. */
  icon?: LucideIcon;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  overflowActions?: OverflowAction[];
  className?: string;
}

/** Cabeçalho padronizado para todas as telas: ícone, título, descrição curta, ação primária única e ações secundárias discretas. */
export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  description,
  icon: Icon,
  primaryAction,
  secondaryActions,
  overflowActions,
  className = "",
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  return (
    <header className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}>
      <div className="flex items-center gap-3.5 min-w-0">
        {Icon && (
          <span
            aria-hidden="true"
            className="hidden sm:flex w-11 h-11 shrink-0 items-center justify-center rounded-2xl bg-primary text-white shadow-ih-xs ring-1 ring-black/5"
          >
            <Icon className="w-5 h-5" strokeWidth={2} />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-[28px] leading-8 font-bold text-ink tracking-tight">{title}</h1>
          {description && <p className="text-sm text-ink-secondary mt-1">{description}</p>}
        </div>
      </div>

      {(primaryAction || secondaryActions || (overflowActions && overflowActions.length > 0)) && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {secondaryActions}
          {overflowActions && overflowActions.length > 0 && (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-label="Mais ações"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-[10px] border border-line bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink motion-fast"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 4, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.97 }}
                    transition={{ duration: 0.15 }}
                    role="menu"
                    className="absolute right-0 mt-2 w-48 rounded-xl border border-line bg-surface-elevated shadow-ih-lg py-1.5 z-40"
                  >
                    {overflowActions.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        role="menuitem"
                        disabled={item.disabled}
                        onClick={() => {
                          setMenuOpen(false);
                          item.onClick();
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-medium flex items-center gap-2.5 motion-fast disabled:opacity-50 ${
                          item.danger
                            ? "text-danger hover:bg-danger/10"
                            : "text-ink-secondary hover:text-ink hover:bg-surface-muted"
                        }`}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
          {primaryAction}
        </div>
      )}
    </header>
  );
};

interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  side?: "top" | "bottom";
  className?: string;
}

/** Tooltip leve e acessível para ícones e botões compactos. */
export const Tooltip: React.FC<TooltipProps> = ({ content, children, side = "top", className = "" }) => {
  const [visible, setVisible] = useState(false);

  return (
    <span
      className={`relative inline-flex ${className}`}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      <AnimatePresence>
        {visible && (
          <motion.span
            role="tooltip"
            initial={{ opacity: 0, y: side === "top" ? 3 : -3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: side === "top" ? 3 : -3 }}
            transition={{ duration: 0.14 }}
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 z-50 whitespace-nowrap rounded-lg border border-line bg-surface-elevated px-2.5 py-1 text-[11px] font-medium text-ink shadow-ih-md ${
              side === "top" ? "bottom-full mb-1.5" : "top-full mt-1.5"
            }`}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
};

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** Painel lateral deslizante (Drawer) para filtros ou detalhes secundários. */
export const Drawer: React.FC<DrawerProps> = ({ isOpen, onClose, title, description, children, footer }) => {
  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex justify-end"
        >
          <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-lg" onClick={onClose} />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-md h-full bg-surface border-l border-line shadow-ih-lg flex flex-col"
          >
            <div className="px-5 py-4 border-b border-line flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-ink">{title}</h3>
                {description && <p className="text-xs text-ink-secondary mt-0.5">{description}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar painel"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-ink-muted motion-fast hover:bg-surface-muted hover:text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">{children}</div>
            {footer && (
              <div className="border-t border-line bg-surface-muted/40 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                {footer}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const TableContainer: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => (
  <div className={`rounded-2xl border border-line bg-surface shadow-ih-xs overflow-hidden ${className}`}>
    <div className="overflow-x-auto">{children}</div>
  </div>
);

export const Table: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = "",
}) => <table className={`w-full text-left border-collapse text-xs ${className}`}>{children}</table>;

export const TableHead: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <thead className="bg-surface-muted/60 text-[11px] font-medium uppercase tracking-wider text-ink-muted border-b border-line">
    {children}
  </thead>
);

export const TableBody: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <tbody className="divide-y divide-line text-ink-secondary">{children}</tbody>
);

export const TableRow: React.FC<React.HTMLAttributes<HTMLTableRowElement>> = ({
  children,
  className = "",
  ...props
}) => (
  <tr className={`hover:bg-surface-muted/40 motion-fast ${className}`} {...props}>
    {children}
  </tr>
);

export const TableTh: React.FC<
  React.ThHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean; hideOnMobile?: boolean }
> = ({ children, numeric = false, hideOnMobile = false, className = "", ...props }) => (
  <th
    className={`px-4 py-3 font-medium ${numeric ? "text-right" : "text-left"} ${
      hideOnMobile ? "hidden md:table-cell" : ""
    } ${className}`}
    {...props}
  >
    {children}
  </th>
);

export const TableTd: React.FC<
  React.TdHTMLAttributes<HTMLTableCellElement> & { numeric?: boolean; hideOnMobile?: boolean }
> = ({ children, numeric = false, hideOnMobile = false, className = "", ...props }) => (
  <td
    className={`px-4 py-3 ${numeric ? "text-right tabular-nums font-medium text-ink" : ""} ${
      hideOnMobile ? "hidden md:table-cell" : ""
    } ${className}`}
    {...props}
  >
    {children}
  </td>
);
