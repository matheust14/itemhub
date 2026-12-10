import { motion, useReducedMotion } from "framer-motion";
import { BarChart3 } from "lucide-react";
import React, { useEffect, useState } from "react";

import { Card, EmptyState } from "./cards.js";
import { Skeleton } from "./metadata.js";

/** Contagem animada suave para valores numéricos em KPIs (respeita prefers-reduced-motion). */
export const AnimatedNumber: React.FC<{
  value: number;
  durationMs?: number;
  formatter?: (val: number) => string;
}> = ({ value, durationMs = 450, formatter = (v) => Math.round(v).toLocaleString("pt-BR") }) => {
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(prefersReducedMotion ? value : 0);

  useEffect(() => {
    if (prefersReducedMotion) {
      setDisplayValue(value);
      return;
    }

    let frameId = 0;
    const start = performance.now();
    const initial = displayValue;
    const delta = value - initial;

    if (delta === 0) return;

    const tick = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(initial + delta * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(value);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, prefersReducedMotion, durationMs]);

  return <span className="tabular-nums">{formatter(displayValue)}</span>;
};

interface ChartCardProps {
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  loading?: boolean;
  empty?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  heightClass?: string;
  delayIndex?: number;
  className?: string;
  children: React.ReactNode;
}

/** Container padronizado para gráficos Recharts com entrada escalonada, loading e estado vazio. */
export const ChartCard: React.FC<ChartCardProps> = ({
  title,
  subtitle,
  headerRight,
  loading = false,
  empty = false,
  emptyTitle = "Sem dados para o período",
  emptyDescription = "Os dados aparecerão automaticamente quando houver registros.",
  heightClass = "h-56",
  delayIndex = 0,
  className = "",
  children,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <motion.div
      initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, delay: Math.min(delayIndex * 0.05, 0.2), ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      <Card className="h-full flex flex-col justify-between">
        <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-ink">{title}</h3>
            {subtitle && <p className="text-xs text-ink-muted mt-0.5">{subtitle}</p>}
          </div>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>

        {loading ? (
          <Skeleton className={`w-full rounded-xl ${heightClass}`} />
        ) : empty ? (
          <EmptyState
            icon={<BarChart3 className="w-5 h-5" />}
            title={emptyTitle}
            description={emptyDescription}
            className="py-8"
          />
        ) : (
          <div className={`w-full ${heightClass}`}>{children}</div>
        )}
      </Card>
    </motion.div>
  );
};
