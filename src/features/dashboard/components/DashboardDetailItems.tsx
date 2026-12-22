import { useMemo } from "react";
import { Link } from "react-router-dom";

import type { Item, StockMovement } from "@/shared/types";

import { DASHBOARD_STATUS_LABELS, type DashboardDetailKind, type DashboardItemStatus } from "../types.js";

const STATUS_TAG_CLASS: Record<DashboardItemStatus, string> = {
  DISPONIVEL: "bg-success/15 text-success",
  ESTOQUE_BAIXO: "bg-warning/15 text-warning",
  INDISPONIVEL: "bg-danger/15 text-danger",
  INATIVO: "bg-surface-muted text-ink-muted",
};
const STATUS_TAG_BASE = "shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold whitespace-nowrap";

function formatNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

interface RankedRow {
  item: Item;
  value: number;
}

export function DashboardDetailItems({
  items,
  movements,
  kind,
}: {
  items: Item[];
  movements: StockMovement[];
  kind: DashboardDetailKind;
}) {
  const isMovementView = kind === "movements";
  const unitLabel = isMovementView ? "movimentações" : "exemplares";

  const ranked = useMemo<RankedRow[]>(() => {
    if (isMovementView) {
      const counts = new Map<string, number>();
      for (const movement of movements) {
        counts.set(movement.itemId, (counts.get(movement.itemId) || 0) + 1);
      }
      return items
        .map((item) => ({ item, value: counts.get(item.id) || 0 }))
        .filter((row) => row.value > 0)
        .sort((first, second) => second.value - first.value)
        .slice(0, 8);
    }
    return [...items]
      .sort((first, second) => second.quantity - first.quantity)
      .slice(0, 8)
      .map((item) => ({ item, value: item.quantity }));
  }, [isMovementView, items, movements]);

  const stats = useMemo(() => {
    if (ranked.length === 0) return null;
    const values = ranked.map((row) => row.value);
    const max = Math.max(...values);
    const min = Math.min(...values);
    const avg = values.reduce((total, value) => total + value, 0) / values.length;
    return { max, min, avg };
  }, [ranked]);

  return (
    <section className="rounded-2xl border border-line bg-surface p-4" aria-label="Resumo dos itens">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Itens mais relevantes</h3>
          <p className="text-xs text-ink-muted">
            {isMovementView
              ? "Publicações com mais movimentações no período"
              : "Publicações com maior volume de exemplares"}
          </p>
        </div>
        {stats && (
          <div className="flex flex-wrap gap-2">
            <span className="rounded-lg border border-line bg-surface-muted/50 px-3 py-1.5 text-xs text-ink-secondary">
              Máx <strong className="font-semibold tabular-nums text-ink">{formatNumber(stats.max)}</strong>
            </span>
            <span className="rounded-lg border border-line bg-surface-muted/50 px-3 py-1.5 text-xs text-ink-secondary">
              Mín <strong className="font-semibold tabular-nums text-ink">{formatNumber(stats.min)}</strong>
            </span>
            <span className="rounded-lg border border-line bg-surface-muted/50 px-3 py-1.5 text-xs text-ink-secondary">
              Média{" "}
              <strong className="font-semibold tabular-nums text-ink">
                {stats.avg.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
              </strong>
            </span>
          </div>
        )}
      </div>

      {ranked.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">Nenhum item para exibir no período.</p>
      ) : (
        <ul className="max-h-56 divide-y divide-line overflow-y-auto pr-1">
          {ranked.map(({ item, value }) => (
            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
              <div className="min-w-0">
                <Link
                  to={`/items/${item.id}`}
                  className="block truncate text-sm font-medium text-ink hover:text-primary-text"
                >
                  {item.name}
                </Link>
                <p className="truncate text-xs text-ink-muted">
                  {item.category?.name || "Sem categoria"}
                  {!isMovementView &&
                    ` · ${formatNumber(item.quantity)} ${item.quantity === 1 ? "exemplar" : "exemplares"}`}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-semibold tabular-nums text-ink">
                  {formatNumber(value)}{" "}
                  <span className="text-xs font-normal text-ink-muted">{unitLabel}</span>
                </span>
                {!isMovementView && (
                  <span className={`${STATUS_TAG_BASE} ${STATUS_TAG_CLASS[item.status] || ""}`}>
                    {DASHBOARD_STATUS_LABELS[item.status] || item.status}
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
