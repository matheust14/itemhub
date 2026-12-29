import { motion } from "framer-motion";
import { PackageOpen } from "lucide-react";
import React from "react";

import { AnimatedNumber } from "./charts.js";
import { IconBadge } from "./iconBadge.js";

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
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className={`ih-card bg-surface border border-line rounded-[18px] p-4 sm:p-5 shadow-ih-xs ${
        hoverEffect ? "hover:border-line hover:shadow-ih-sm motion-base" : ""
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
    primary: "bg-primary",
    success: "bg-success-solid",
    warning: "bg-warning-solid",
    danger: "bg-danger-solid",
    accent: "bg-accent",
  };

  const progressFills: Record<NonNullable<MetricSquareCardProps["badgeVariant"]>, string> = {
    primary: "bg-primary",
    success: "bg-success-solid",
    warning: "bg-warning-solid",
    danger: "bg-danger-solid",
    accent: "bg-accent",
  };

  const statToneClass: Record<NonNullable<MetricSquareCardProps["badgeVariant"]>, string> = {
    primary: "ih-stat--info",
    success: "ih-stat--success",
    warning: "ih-stat--warning",
    danger: "ih-stat--danger",
    accent: "ih-stat--info",
  };

  return (
    <button
      type="button"
      onClick={onClick}
      className={`ih-card ih-stat ${statToneClass[badgeVariant]} w-full min-h-[44px] text-left border border-line rounded-2xl p-4 sm:p-5 shadow-ih-xs flex flex-col justify-between gap-4 motion-base group relative overflow-hidden select-none cursor-pointer touch-manipulation hover:border-line hover:shadow-ih-sm active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50`}
    >
      <div className="flex items-center justify-between gap-2">
        <div
          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 text-white shadow-ih-xs ring-1 ring-black/5 motion-fast group-hover:scale-105 ${iconTones[badgeVariant]}`}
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
          <span className="text-xl sm:text-[26px] font-semibold text-ink tracking-tight tabular-nums leading-none">
            {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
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
          <span className="text-ink-secondary font-medium ml-auto">{footerActionText}</span>
        </div>
      </div>
    </button>
  );
};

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
    ESTOQUE_BAIXO: "Abaixo do mínimo",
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

// 10. Estado Vazio Refinado
export const EmptyState: React.FC<{
  icon?: React.ComponentProps<typeof IconBadge>["icon"];
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
}> = ({ icon, title, description, action, className = "" }) => (
  <div
    className={`flex flex-col items-center justify-center text-center py-12 px-6 rounded-2xl border border-dashed border-line-strong bg-surface-muted/30 ${className}`}
  >
    <IconBadge icon={icon ?? PackageOpen} tone="neutral" size="lg" className="mb-3" />
    <p className="text-sm font-semibold text-ink">{title}</p>
    {description && <p className="text-xs text-ink-secondary mt-1 max-w-sm leading-relaxed">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export interface SectionPanelProps {
  children: React.ReactNode;
  /** Cor de destaque da seção: borda a 45% e título na cor. */
  accent?: string;
  title?: string;
  className?: string;
}

/** Painel de seção do design-reference: raio 18, borda na cor da seção. */
export const SectionPanel: React.FC<SectionPanelProps> = ({
  children,
  accent,
  title,
  className = "",
}) => (
  <section
    className={`ih-panel ${accent ? "ih-panel--accent" : ""} ${className}`}
    style={accent ? ({ "--ih-panel-accent": accent } as React.CSSProperties) : undefined}
  >
    {title && <h3 className="ih-panel-title">{title}</h3>}
    {children}
  </section>
);
