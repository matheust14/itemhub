import type { ModalTone } from "@/shared/components";
import type { Item } from "@/shared/types";

import type {
  DashboardDetailKind,
  DashboardItemStatus,
  DashboardMovementChange,
} from "../types.js";
import { DASHBOARD_STATUS_LABELS } from "../types.js";

const ACCENT_TEXT: Record<ModalTone, string> = {
  primary: "text-primary-text",
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  accent: "text-accent",
};

function formatNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

interface DashboardDetailHeroProps {
  kind: DashboardDetailKind;
  itemStatus?: DashboardItemStatus;
  /** itens já filtrados (categoria + situação do painel) */
  items: Item[];
  /** contagem por situação considerando apenas o filtro de categoria */
  statusCounts: Record<DashboardItemStatus, number>;
  total: number;
  totalLabel: string;
  movementChange?: DashboardMovementChange;
  movementTotals?: { entradas: number; saidas: number };
  tone: ModalTone;
}

/** Indicador principal grande do painel — sem caixa, cor só no número/detalhes. */
export function DashboardDetailHero({
  kind,
  itemStatus,
  items,
  statusCounts,
  total,
  totalLabel,
  movementChange,
  movementTotals,
  tone,
}: DashboardDetailHeroProps) {
  const accent = ACCENT_TEXT[tone];
  const isStockOk = kind === "items" && itemStatus === "DISPONIVEL";
  const isRestock = kind === "restock";
  const isMovements = kind === "movements";

  if (isStockOk) {
    const ok = statusCounts.DISPONIVEL;
    const low = statusCounts.ESTOQUE_BAIXO;
    const empty = statusCounts.INDISPONIVEL;
    const activeTotal = ok + low + empty;
    const okPercent = activeTotal > 0 ? (ok / activeTotal) * 100 : 0;
    const lowPercent = activeTotal > 0 ? (low / activeTotal) * 100 : 0;
    const emptyPercent = activeTotal > 0 ? (empty / activeTotal) * 100 : 0;

    return (
      <section aria-label="Indicador principal" className="space-y-3">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className={`font-display text-4xl font-bold leading-none tabular-nums sm:text-5xl ${accent}`}>
            {Math.round(okPercent)}%
          </p>
          <p className="text-sm text-ink-secondary">
            do estoque com exemplares suficientes
            {activeTotal > 0 && (
              <>
                {" "}
                — {formatNumber(ok)} de {formatNumber(activeTotal)} títulos
              </>
            )}
          </p>
        </div>
        <div
          className="flex h-2.5 overflow-hidden rounded-full bg-surface-muted"
          role="img"
          aria-label={`${Math.round(okPercent)}% disponível, ${Math.round(lowPercent)}% com poucos, ${Math.round(emptyPercent)}% zerado`}
        >
          <span className="bg-success" style={{ width: `${okPercent}%` }} />
          <span className="bg-warning" style={{ width: `${lowPercent}%` }} />
          <span className="bg-danger" style={{ width: `${emptyPercent}%` }} />
        </div>
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-success" aria-hidden="true" />
            Ok <strong className="tabular-nums text-ink">{formatNumber(ok)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />
            Poucos <strong className="tabular-nums text-ink">{formatNumber(low)}</strong>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-danger" aria-hidden="true" />
            Zerado <strong className="tabular-nums text-ink">{formatNumber(empty)}</strong>
          </span>
        </div>
      </section>
    );
  }

  if (isRestock) {
    const zerados = items.filter((item) => item.status === "INDISPONIVEL").length;
    const poucos = items.length - zerados;
    return (
      <section aria-label="Indicador principal" className="space-y-1.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className={`font-display text-4xl font-bold leading-none tabular-nums sm:text-5xl ${accent}`}>
            {formatNumber(total)}
          </p>
          <p className="text-sm text-ink-secondary">{totalLabel.toLowerCase()}</p>
        </div>
        <p className="text-sm text-ink-secondary">
          <strong className="tabular-nums text-ink">{formatNumber(zerados)}</strong> zerados ·{" "}
          <strong className="tabular-nums text-ink">{formatNumber(poucos)}</strong> com poucos exemplares
        </p>
      </section>
    );
  }

  if (isMovements && movementTotals && movementChange) {
    const changeClass = movementChange.neutral
      ? "text-ink-muted"
      : movementChange.positive
        ? "text-success"
        : "text-danger";
    return (
      <section aria-label="Indicador principal" className="space-y-1.5">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p className={`font-display text-4xl font-bold leading-none tabular-nums sm:text-5xl ${accent}`}>
            {formatNumber(total)}
          </p>
          <p className="text-sm text-ink-secondary">{totalLabel.toLowerCase()}</p>
          <span
            className={`rounded-full bg-surface-muted px-2.5 py-1 text-xs font-semibold tabular-nums ${changeClass}`}
          >
            {movementChange.label}
          </span>
        </div>
        <p className="text-sm text-ink-secondary">
          <strong className="tabular-nums text-ink">{formatNumber(movementTotals.entradas)}</strong>{" "}
          {movementTotals.entradas === 1 ? "entrada" : "entradas"} ·{" "}
          <strong className="tabular-nums text-ink">{formatNumber(movementTotals.saidas)}</strong>{" "}
          {movementTotals.saidas === 1 ? "saída" : "saídas"} de exemplares
        </p>
      </section>
    );
  }

  return (
    <section aria-label="Indicador principal" className="space-y-1.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className={`font-display text-4xl font-bold leading-none tabular-nums sm:text-5xl ${accent}`}>
          {formatNumber(total)}
        </p>
        <p className="text-sm text-ink-secondary">{totalLabel}</p>
      </div>
      {kind === "items" && itemStatus && (
        <p className="text-sm text-ink-secondary">{DASHBOARD_STATUS_LABELS[itemStatus]}</p>
      )}
    </section>
  );
}
