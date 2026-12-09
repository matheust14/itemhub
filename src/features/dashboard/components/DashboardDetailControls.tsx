import type { Category } from "@/shared/types";

import type { DashboardDetailPeriod } from "../types.js";

export type { DashboardDetailPeriod } from "../types.js";

export function DashboardDetailControls({
  period,
  categoryId,
  categories,
  customStart,
  customEnd,
  total,
  totalLabel,
  movementCount,
  movementChange,
  hasValidRange,
  onPeriodChange,
  onCategoryChange,
  onCustomStartChange,
  onCustomEndChange,
}: {
  period: DashboardDetailPeriod;
  categoryId: string;
  categories: Category[];
  customStart: string;
  customEnd: string;
  total: number;
  totalLabel: string;
  movementCount: number;
  movementChange: { label: string; positive: boolean };
  hasValidRange: boolean;
  onPeriodChange: (period: DashboardDetailPeriod) => void;
  onCategoryChange: (categoryId: string) => void;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
}) {
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="space-y-1 text-xs font-medium text-ink-secondary">
            Período
            <select
              value={period}
              onChange={(event) => onPeriodChange(event.target.value as DashboardDetailPeriod)}
              className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="7d">Últimos 7 dias</option>
              <option value="30d">Últimos 30 dias</option>
              <option value="12m">Últimos 12 meses</option>
              <option value="custom">Personalizado</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-ink-secondary">
            Categoria
            <select
              value={categoryId}
              onChange={(event) => onCategoryChange(event.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
            >
              <option value="">Todas as categorias</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          {period === "custom" && (
            <>
              <label className="space-y-1 text-xs font-medium text-ink-secondary">
                De
                <input
                  type="date"
                  value={customStart}
                  max={customEnd}
                  onChange={(event) => onCustomStartChange(event.target.value)}
                  className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </label>
              <label className="space-y-1 text-xs font-medium text-ink-secondary">
                Até
                <input
                  type="date"
                  value={customEnd}
                  min={customStart}
                  onChange={(event) => onCustomEndChange(event.target.value)}
                  className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </label>
            </>
          )}
        </div>
        <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3 sm:min-w-48">
          <p className="text-xs text-ink-muted">{totalLabel}</p>
          <p className="mt-1 text-2xl font-display font-bold tabular-nums text-ink">
            {total.toLocaleString("pt-BR")}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3 sm:min-w-48">
          <p className="text-xs text-ink-muted">Movimentações vs. período anterior</p>
          <p
            className={`mt-1 text-2xl font-display font-bold tabular-nums ${
              movementChange.positive ? "text-success" : "text-danger"
            }`}
          >
            {movementChange.label}
          </p>
          <p className="text-xs text-ink-muted">{movementCount.toLocaleString("pt-BR")} neste período</p>
        </div>
      </div>

      {!hasValidRange && (
        <div
          role="alert"
          className="rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm text-ink-secondary"
        >
          Escolha um intervalo de datas válido para carregar os gráficos.
        </div>
      )}
    </>
  );
}
