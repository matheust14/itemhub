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

const MOVEMENT_TYPE_META: Record<StockMovement["type"], { label: string; className: string }> = {
  ENTRADA: { label: "Entrada", className: "bg-success/15 text-success" },
  SAIDA: { label: "Saída", className: "bg-danger/15 text-danger" },
  AJUSTE: { label: "Ajuste", className: "bg-surface-muted text-ink-secondary" },
};

function formatNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

function formatMovementDate(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return date.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function movementDelta(movement: StockMovement): number {
  if (movement.prevQuantity !== undefined && movement.nextQuantity !== undefined) {
    return movement.nextQuantity - movement.prevQuantity;
  }
  return movement.type === "SAIDA" ? -movement.quantity : movement.quantity;
}

interface RankedRow {
  item: Item;
  value: number;
}

function RankedItemsList({ items, movements, kind }: { items: Item[]; movements: StockMovement[]; kind: DashboardDetailKind }) {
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

function RestockList({ items }: { items: Item[] }) {
  const prioritized = useMemo(
    () =>
      [...items].sort((first, second) => {
        const rank = (item: Item) => (item.status === "INDISPONIVEL" ? 0 : 1);
        const missing = (item: Item) => Math.max(0, item.minQuantity - item.quantity);
        return rank(first) - rank(second) || missing(second) - missing(first);
      }),
    [items]
  );

  return (
    <section className="rounded-2xl border border-line bg-surface p-4" aria-label="Títulos para repor">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-ink">Fila de reposição</h3>
        <p className="text-xs text-ink-muted">Zerados primeiro, depois os mais abaixo do mínimo</p>
      </div>
      {prioritized.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">Nenhum título precisa de reposição.</p>
      ) : (
        <ul className="max-h-72 divide-y divide-line overflow-y-auto pr-1">
          {prioritized.map((item) => {
            const missing = Math.max(0, item.minQuantity - item.quantity);
            return (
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
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-right text-xs text-ink-secondary">
                    Tem <strong className="tabular-nums text-ink">{formatNumber(item.quantity)}</strong>
                    {" · "}mín. <span className="tabular-nums">{formatNumber(item.minQuantity)}</span>
                    {missing > 0 && (
                      <>
                        {" · "}faltam <strong className="tabular-nums text-warning">{formatNumber(missing)}</strong>
                      </>
                    )}
                  </span>
                  <span className={`${STATUS_TAG_BASE} ${STATUS_TAG_CLASS[item.status] || ""}`}>
                    {DASHBOARD_STATUS_LABELS[item.status] || item.status}
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function MovementList({ movements, items }: { movements: StockMovement[]; items: Item[] }) {
  const itemNameById = useMemo(() => new Map(items.map((item) => [item.id, item.name])), [items]);
  const recent = useMemo(
    () =>
      [...movements]
        .sort((first, second) => second.createdAt.localeCompare(first.createdAt))
        .slice(0, 12),
    [movements]
  );

  return (
    <section className="rounded-2xl border border-line bg-surface p-4" aria-label="Movimentações recentes">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-ink">Movimentações recentes</h3>
        <p className="text-xs text-ink-muted">Últimas entradas, saídas e ajustes do período</p>
      </div>
      {recent.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-muted">Sem movimentações no período.</p>
      ) : (
        <ul className="max-h-72 divide-y divide-line overflow-y-auto pr-1">
          {recent.map((movement) => {
            const meta = MOVEMENT_TYPE_META[movement.type] || MOVEMENT_TYPE_META.AJUSTE;
            const delta = movementDelta(movement);
            const itemName = movement.itemName || itemNameById.get(movement.itemId) || "Item";
            return (
              <li key={movement.id} className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-ink">{itemName}</p>
                  <p className="truncate text-xs text-ink-muted">
                    {meta.label}
                    {movement.reason ? ` · ${movement.reason}` : ""}
                    {movement.userName ? ` · ${movement.userName}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="text-xs text-ink-muted tabular-nums">{formatMovementDate(movement.createdAt)}</span>
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      delta > 0 ? "text-success" : delta < 0 ? "text-danger" : "text-ink-secondary"
                    }`}
                  >
                    {delta > 0 ? "+" : ""}
                    {formatNumber(delta)}
                  </span>
                  <span className={`${STATUS_TAG_BASE} ${meta.className}`}>{meta.label}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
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
  if (kind === "restock") return <RestockList items={items} />;
  if (kind === "movements") return <MovementList movements={movements} items={items} />;
  return <RankedItemsList items={items} movements={movements} kind={kind} />;
}
