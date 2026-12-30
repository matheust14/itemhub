import type { Category } from "@/shared/types";

import type { DashboardDetailPeriod } from "../types.js";

export type { DashboardDetailPeriod } from "../types.js";

const selectClass =
  "h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40";
const labelClass = "space-y-1 text-xs font-medium text-ink-secondary";

export function DashboardDetailControls({
  period,
  categoryId,
  categories,
  customStart,
  customEnd,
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
  hasValidRange: boolean;
  onPeriodChange: (period: DashboardDetailPeriod) => void;
  onCategoryChange: (categoryId: string) => void;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
}) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Período
          <select
            value={period}
            onChange={(event) => onPeriodChange(event.target.value as DashboardDetailPeriod)}
            className={selectClass}
          >
            <option value="7d">Últimos 7 dias</option>
            <option value="30d">Últimos 30 dias</option>
            <option value="12m">Últimos 12 meses</option>
            <option value="custom">Personalizado</option>
          </select>
        </label>
        <label className={labelClass}>
          Categoria
          <select
            value={categoryId}
            onChange={(event) => onCategoryChange(event.target.value)}
            className={selectClass}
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
            <label className={labelClass}>
              De
              <input
                type="date"
                value={customStart}
                max={customEnd}
                onChange={(event) => onCustomStartChange(event.target.value)}
                className={selectClass}
              />
            </label>
            <label className={labelClass}>
              Até
              <input
                type="date"
                value={customEnd}
                min={customStart}
                onChange={(event) => onCustomEndChange(event.target.value)}
                className={selectClass}
              />
            </label>
          </>
        )}
      </div>

      {!hasValidRange && (
        <div
          role="alert"
          className="rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm text-ink-secondary"
        >
          Escolha um intervalo de datas válido para carregar os gráficos.
        </div>
      )}
    </div>
  );
}
