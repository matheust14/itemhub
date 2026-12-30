import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import React from "react";

import { AnimatedNumber } from "./charts.js";
import { Skeleton } from "./metadata.js";

export type KpiTone = "primary" | "success" | "warning" | "danger" | "neutral";

/** Mapeia o tom semântico do KPI para o token de card colorido (.ih-stat--*). */
const statToneClass: Record<KpiTone, string> = {
  primary: "ih-stat--info",
  success: "ih-stat--success",
  warning: "ih-stat--warning",
  danger: "ih-stat--danger",
  neutral: "ih-stat--neutral",
};

const toneText: Record<KpiTone, string> = {
  primary: "text-primary-text",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  neutral: "text-ink",
};

const toneSolid: Record<KpiTone, string> = {
  primary: "bg-primary",
  success: "bg-success-solid",
  warning: "bg-warning-solid",
  danger: "bg-danger-solid",
  neutral: "bg-ink-secondary",
};

/** Mini sparkline em SVG puro — sem dependências, respeita o tema via tokens. */
const Sparkline: React.FC<{ data: number[]; tone: KpiTone }> = ({ data, tone }) => {
  const strokeByTone: Record<KpiTone, string> = {
    primary: "rgb(var(--ih-primary))",
    success: "rgb(var(--ih-success-solid))",
    warning: "rgb(var(--ih-warning-solid))",
    danger: "rgb(var(--ih-danger-solid))",
    neutral: "rgb(var(--ih-ink-muted))",
  };

  if (data.length < 2) return null;

  const width = 120;
  const height = 32;
  const padding = 2;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const stepX = (width - padding * 2) / (data.length - 1);
  const points = data.map((value, index) => {
    const x = padding + index * stepX;
    const y = padding + (1 - (value - min) / span) * (height - padding * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = points.join(" ");
  const area = `${padding},${height - padding} ${line} ${width - padding},${height - padding}`;
  const stroke = strokeByTone[tone];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="h-8 w-full"
      aria-hidden="true"
      focusable="false"
    >
      <polygon points={area} fill={stroke} opacity={0.08} />
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};

export interface KpiDelta {
  /** Variação percentual (ex.: 12 = +12%). Use `invert` quando menos é melhor. */
  percent: number;
  label?: string;
}

interface KpiCardProps {
  label: string;
  value: number | string;
  subtitle?: string;
  /** Unidade exibida menor ao lado do valor (ex.: "itens", "ex."). */
  unit?: string;
  /** Ícone exibido em um quadrado tonalizado pela cor semântica do card. */
  icon?: React.ReactNode;
  tone?: KpiTone;
  delta?: KpiDelta;
  /** true quando uma queda representa melhora (ex.: itens esgotados). */
  invertDelta?: boolean;
  sparkline?: number[];
  onClick?: () => void;
  loading?: boolean;
  className?: string;
}

/** Card de indicador-chave (StatCard): ícone tonalizado, rótulo em caixa alta, valor tabular, unidade e linha de apoio com variação. */
export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  subtitle,
  unit,
  icon,
  tone = "neutral",
  delta,
  invertDelta = false,
  sparkline,
  onClick,
  loading = false,
  className = "",
}) => {
  const prefersReducedMotion = useReducedMotion();

  if (loading) {
    return <Skeleton className={`h-32 w-full rounded-xl ${className}`} />;
  }

  const isZero = typeof value === "number" ? value === 0 : value === "0" || value === "";

  const deltaDirection =
    delta === undefined || delta.percent === 0
      ? "flat"
      : delta.percent > 0
        ? invertDelta
          ? "down"
          : "up"
        : invertDelta
          ? "up"
          : "down";

  const deltaIcon =
    deltaDirection === "up" ? (
      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
    ) : deltaDirection === "down" ? (
      <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
    ) : (
      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
    );

  const deltaColor =
    deltaDirection === "flat" ? "text-ink-muted" : deltaDirection === "up" ? "text-success" : "text-danger";

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          {icon && (
            <span
              aria-hidden="true"
              className={`mt-0.5 w-9 h-9 shrink-0 inline-flex items-center justify-center rounded-xl text-white shadow-ih-xs ring-1 ring-black/5 ${toneSolid[tone]}`}
            >
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted truncate">
              {label}
            </p>
            <p
              className={`mt-1 text-2xl sm:text-[26px] leading-8 font-bold tracking-tight tabular-nums ${toneText[tone]} ${isZero ? "opacity-50" : ""}`}
            >
              {typeof value === "number" ? <AnimatedNumber value={value} /> : value}
              {unit && <span className="ml-1 text-xs font-medium text-ink-muted">{unit}</span>}
            </p>
          </div>
        </div>
        {delta && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-semibold tabular-nums bg-canvas ${deltaColor}`}
          >
            {deltaIcon}
            {Math.abs(delta.percent)}%
          </span>
        )}
      </div>

      {sparkline && sparkline.length > 1 && (
        <div className="mt-3">
          <Sparkline data={sparkline} tone={tone} />
        </div>
      )}

      {(subtitle || delta?.label) && (
        <p className="mt-2 text-xs text-ink-muted truncate">{delta?.label ?? subtitle}</p>
      )}
    </>
  );

  const baseClass = `ih-card ih-stat ${statToneClass[tone]} block w-full rounded-2xl border border-line p-4 sm:p-5 shadow-ih-xs text-left ${className}`;

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className={`${baseClass} motion-base hover:border-line-strong hover:shadow-ih-sm cursor-pointer`}
      >
        {content}
      </motion.button>
    );
  }

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className={baseClass}
    >
      {content}
    </motion.div>
  );
};

export interface KpiTileProps {
  label: string;
  value: number | string;
  /** Ícone SVG de linha (20px) exibido à direita do tile. */
  icon?: React.ReactNode;
  /** Cor de destaque do tile; usa a cor da seção da tela. */
  accent?: string;
  /** Fundo saturado escuro (ex.: "#155E75") para o tile preenchido. */
  fill?: string;
  onClick?: () => void;
  className?: string;
}

/** Tile de indicador 66px do design-reference: rótulo + valor à esquerda, ícone à direita. */
export const KpiTile: React.FC<KpiTileProps> = ({
  label,
  value,
  icon,
  accent,
  fill,
  onClick,
  className = "",
}) => {
  const isZero =
    typeof value === "number"
      ? value === 0
      : !/[1-9]/.test(String(value).replace(/[^\d]/g, ""));
  const effectiveFill = isZero ? undefined : fill;
  const style = {
    "--ih-kpi-accent": accent,
    "--ih-kpi-bg": effectiveFill,
  } as React.CSSProperties;
  const classes = [
    "ih-kpi-tile",
    effectiveFill ? "ih-kpi-tile--fill" : accent ? "ih-kpi-tile--accent" : "",
    onClick ? "ih-tap cursor-pointer text-left w-full" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  const content = (
    <>
      <span className="min-w-0">
        <span className="ih-kpi-tile-label block">{label}</span>
        <span className="ih-kpi-tile-value block">{typeof value === "number" ? value.toLocaleString("pt-BR") : value}</span>
      </span>
      {icon && <span className="ih-kpi-tile-icon shrink-0 flex items-center">{icon}</span>}
    </>
  );
  if (onClick) {
    return (
      <button type="button" onClick={onClick} style={style} className={classes}>
        {content}
      </button>
    );
  }
  return (
    <div style={style} className={classes}>
      {content}
    </div>
  );
};
