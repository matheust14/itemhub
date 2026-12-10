import { useMemo } from "react";
import { Link } from "react-router-dom";

import type { Item, StockMovement } from "@/shared/types";

import type {
  DashboardCategoryBar,
  DashboardMetrics,
  DashboardPeriodMovementsSummary,
  DashboardTrendPoint,
} from "../types.js";

function formatNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

function formatRelativeShort(value: string): string {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "data indisponível";
  const seconds = Math.abs(Math.round((timestamp - Date.now()) / 1000));
  if (seconds < 60) return "agora";
  if (seconds < 3600) return `há ${Math.floor(seconds / 60)} min`;
  if (seconds < 86400) return `há ${Math.floor(seconds / 3600)} h`;
  const days = Math.floor(seconds / 86400);
  if (days === 1) return "ontem";
  if (days < 7) return `há ${days} d`;
  return new Date(timestamp).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export function DashboardSummaryCards({
  metrics,
  movementSummary,
  periodDays,
}: {
  metrics: DashboardMetrics;
  movementSummary: DashboardPeriodMovementsSummary;
  periodDays: number;
}) {
  const activeTotal = metrics.disponivel + metrics.estoqueBaixo + metrics.indisponivel;
  const restockCount = metrics.estoqueBaixo + metrics.indisponivel;
  const okPercent = activeTotal > 0 ? (metrics.disponivel / activeTotal) * 100 : 0;
  const lowPercent = activeTotal > 0 ? (metrics.estoqueBaixo / activeTotal) * 100 : 0;
  const emptyPercent = activeTotal > 0 ? (metrics.indisponivel / activeTotal) * 100 : 0;
  const delta = movementSummary.deltaPercent;

  return (
    <>
      <article className="flex h-full flex-col rounded-2xl bg-[var(--green-bg)] p-4 text-[var(--green)]">
        <h3 className="text-sm font-medium">Acervo em ordem</h3>
        <p className="mt-2 text-[36px] font-semibold leading-none tabular-nums">{Math.round(okPercent)}%</p>
        <p className="mt-2 text-[13px] leading-5">
          {formatNumber(metrics.disponivel)} de {formatNumber(activeTotal)} títulos com exemplares suficientes
        </p>
        <div
          className="mt-4 flex h-1.5 w-full overflow-hidden rounded-full bg-[var(--neutral-bg)]"
          aria-hidden="true"
        >
          <span className="h-full bg-[var(--green-bar)]" style={{ width: `${okPercent}%` }} />
          <span className="h-full bg-[#f5b014]" style={{ width: `${lowPercent}%` }} />
          <span className="h-full bg-[var(--red)]" style={{ width: `${emptyPercent}%` }} />
        </div>
        <div className="mt-3 space-y-1 text-[12px] leading-4">
          <span className="block">Verde: ok</span>
          <span className="block">Amarelo: poucos</span>
          <span className="block">Vermelho: zerado</span>
        </div>
      </article>

      <article className="flex h-full flex-col rounded-2xl bg-[var(--amber-bg)] p-4 text-[var(--amber)]">
        <h3 className="text-sm font-medium">Precisam de reposição</h3>
        <p className="mt-2 text-[36px] font-semibold leading-none tabular-nums">
          {formatNumber(restockCount)}
        </p>
        <p className="mt-2 text-[13px] leading-5">títulos para comprar ou repor</p>
        <div className="mt-3 space-y-2 text-[13px] leading-[1.5]">
          <p>{formatNumber(metrics.estoqueBaixo)} com poucos exemplares, abaixo do mínimo definido</p>
          <p>{formatNumber(metrics.indisponivel)} sem nenhum exemplar</p>
        </div>
        <Link
          to="/items"
          className="mt-auto inline-flex pt-3 text-sm font-medium text-[var(--amber)] transition-colors duration-150 hover:text-[#f2b84b]"
        >
          Ver lista de reposição →
        </Link>
      </article>

      <article className="flex h-full flex-col rounded-2xl bg-[var(--neutral-bg)] p-4">
        <h3 className="text-sm font-medium text-[var(--text-secondary)]">Movimentações</h3>
        <p className="mt-2 text-[36px] font-semibold leading-none text-white tabular-nums">
          {formatNumber(movementSummary.currentQuantity)}
        </p>
        <p className="mt-2 text-[13px] leading-5 text-[var(--text-secondary)]">
          entradas e saídas nos últimos {periodDays} dias
        </p>
        <p className="mt-2 text-[13px] leading-5 text-[var(--text-secondary)]">
          <span className="tabular-nums">
            {formatNumber(movementSummary.entradas)} entradas · {formatNumber(movementSummary.saidas)} saídas
          </span>
        </p>
        <p className="mt-1 text-[13px] leading-5">
          {delta === null ? (
            <span className="text-[var(--text-secondary)]">Sem base de comparação no período anterior</span>
          ) : (
            <>
              <span className={delta >= 0 ? "text-[var(--green)]" : "text-[var(--red)]"}>
                {Math.abs(delta)}% {delta >= 0 ? "a mais" : "a menos"}
              </span>{" "}
              <span className="text-[var(--text-secondary)]">que nos {periodDays} dias anteriores</span>
            </>
          )}
        </p>
        <p className="mt-auto pt-3 text-[13px] leading-5 text-[var(--text-secondary)]">
          Estoque total:{" "}
          <span className="text-[var(--text-primary)]">{formatNumber(metrics.totalStockQuantity)}</span>{" "}
          exemplares
        </p>
      </article>
    </>
  );
}

const CHART_PLOT = { left: 12, right: 98, top: 8, bottom: 92 } as const;

function niceStep(maxValue: number): number {
  const target = maxValue / 4;
  const steps = [
    1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1_000, 2_000, 2_500, 5_000, 10_000, 20_000, 25_000, 50_000,
    100_000,
  ];
  return steps.find((step) => step >= target) ?? 100_000;
}

export function DashboardMovementChart({ data, loading }: { data: DashboardTrendPoint[]; loading: boolean }) {
  const weekly = useMemo(() => {
    const buckets = new Map<number, { key: string; label: string; entradas: number; saidas: number }>();
    data.forEach((point, index) => {
      const weekIndex = Math.floor(index / 7);
      const current = buckets.get(weekIndex) || {
        key: `week-${weekIndex + 1}`,
        label: `Semana ${weekIndex + 1}`,
        entradas: 0,
        saidas: 0,
      };
      current.entradas += point.entradas;
      current.saidas += point.saidas;
      buckets.set(weekIndex, current);
    });
    return Array.from(buckets.values());
  }, [data]);

  const totals = useMemo(
    () =>
      weekly.reduce(
        (acc, point) => ({
          entradas: acc.entradas + point.entradas,
          saidas: acc.saidas + point.saidas,
        }),
        { entradas: 0, saidas: 0 }
      ),
    [weekly]
  );
  const hasMovements = totals.entradas > 0 || totals.saidas > 0;

  const geometry = useMemo(() => {
    if (!hasMovements || weekly.length === 0) return null;
    const maxValue = Math.max(...weekly.flatMap((point) => [point.entradas, point.saidas]), 1);
    const step = niceStep(maxValue);
    const yMax = Math.max(step, Math.ceil(maxValue / step) * step);
    const ticks = Array.from({ length: Math.floor(yMax / step) + 1 }, (_, index) => index * step);
    const xFor = (index: number) =>
      weekly.length === 1
        ? (CHART_PLOT.left + CHART_PLOT.right) / 2
        : CHART_PLOT.left + (index * (CHART_PLOT.right - CHART_PLOT.left)) / (weekly.length - 1);
    const yFor = (value: number) => CHART_PLOT.bottom - (value / yMax) * (CHART_PLOT.bottom - CHART_PLOT.top);
    const pointsFor = (values: number[]) =>
      values.map((value, index) => ({ x: xFor(index), y: yFor(value), value }));
    return {
      ticks,
      yMax,
      entradasPoints: pointsFor(weekly.map((point) => point.entradas)),
      saidasPoints: pointsFor(weekly.map((point) => point.saidas)),
    };
  }, [hasMovements, weekly]);

  const lastEntradasPoint = geometry?.entradasPoints[geometry.entradasPoints.length - 1];
  const lastSaidasPoint = geometry?.saidasPoints[geometry.saidasPoints.length - 1];

  return (
    <section aria-label="Exemplares que entraram e saíram">
      <h2 className="text-base font-semibold text-white">Exemplares que entraram e saíram</h2>
      <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
        Total por semana. Quando a linha azul fica acima, o estoque está crescendo.
      </p>

      {loading ? (
        <div className="ih-skeleton mt-4 h-[150px] w-full rounded-lg" />
      ) : !hasMovements || !geometry ? (
        <p className="mt-4 text-[13px] text-[var(--text-secondary)]">Sem movimentações no período.</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-[3px] w-5 rounded bg-[var(--blue)]" aria-hidden="true" />
              Entradas ({formatNumber(totals.entradas)})
            </span>
            <span className="inline-flex items-center gap-2">
              <span
                className="inline-block h-0 w-5 border-t-2 border-dashed border-[var(--orange-line)]"
                aria-hidden="true"
              />
              Saídas ({formatNumber(totals.saidas)})
            </span>
          </div>

          <div className="mt-4">
            <div className="relative h-[130px]">
              <svg
                className="absolute inset-0 h-full w-full"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                role="img"
                aria-label="Gráfico de exemplares que entraram e saíram por semana"
              >
                <title>Entradas e saídas por semana</title>
                {geometry.ticks
                  .filter((tick) => tick > 0)
                  .map((tick) => {
                    const y =
                      CHART_PLOT.bottom - (tick / geometry.yMax) * (CHART_PLOT.bottom - CHART_PLOT.top);
                    return (
                      <line
                        key={tick}
                        x1={CHART_PLOT.left}
                        x2={CHART_PLOT.right}
                        y1={y}
                        y2={y}
                        stroke="#e6e6e6"
                        strokeOpacity="0.9"
                        strokeWidth="1"
                        vectorEffect="non-scaling-stroke"
                      />
                    );
                  })}
                <polyline
                  points={geometry.entradasPoints.map((point) => `${point.x},${point.y}`).join(" ")}
                  fill="none"
                  stroke="var(--blue)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
                <polyline
                  points={geometry.saidasPoints.map((point) => `${point.x},${point.y}`).join(" ")}
                  fill="none"
                  stroke="var(--orange-line)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="6 4"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>

              {geometry.ticks.map((tick) => {
                const y = CHART_PLOT.bottom - (tick / geometry.yMax) * (CHART_PLOT.bottom - CHART_PLOT.top);
                return (
                  <span
                    key={tick}
                    className="pointer-events-none absolute left-0 text-[13px] text-[var(--text-secondary)]"
                    style={{ top: `${y}%`, transform: "translateY(-50%)" }}
                  >
                    {tick}
                  </span>
                );
              })}

              {lastEntradasPoint && (
                <span
                  className="pointer-events-none absolute h-3 w-3 rounded-full bg-[var(--blue)]"
                  style={{
                    left: `${lastEntradasPoint.x}%`,
                    top: `${lastEntradasPoint.y}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  aria-hidden="true"
                />
              )}
              {lastSaidasPoint && (
                <span
                  className="pointer-events-none absolute h-3 w-3 rounded-full bg-[var(--orange-line)]"
                  style={{
                    left: `${lastSaidasPoint.x}%`,
                    top: `${lastSaidasPoint.y}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  aria-hidden="true"
                />
              )}
            </div>

            <div
              className="mt-1 flex justify-between"
              style={{ paddingLeft: `${CHART_PLOT.left}%`, paddingRight: `${100 - CHART_PLOT.right}%` }}
            >
              {weekly.map((point) => (
                <span
                  key={point.key}
                  className="min-w-0 text-center text-[13px] text-[var(--text-secondary)]"
                >
                  {point.label}
                </span>
              ))}
            </div>
          </div>
        </>
      )}
    </section>
  );
}

export function DashboardRestockList({
  items,
  totalCount,
  loading,
}: {
  items: Item[];
  totalCount: number;
  loading: boolean;
}) {
  return (
    <section aria-label="Repor primeiro">
      <h2 className="text-base font-semibold text-white">Repor primeiro</h2>
      <p className="mt-1 text-[13px] text-[var(--text-secondary)]">
        Títulos com menos exemplares que o mínimo
      </p>

      {loading ? (
        <div className="mt-3 space-y-2">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="ih-skeleton h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="mt-4 text-[13px] text-[var(--text-secondary)]">Nenhum título precisa de reposição.</p>
      ) : (
        <div className="mt-2">
          {items.map((item, index) => {
            const exhausted = item.status === "INDISPONIVEL";
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-3 py-3 ${
                  index > 0 ? "border-t border-[var(--divider)]" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-[15px] text-[var(--text-primary)]" title={item.name}>
                    {item.name}
                  </p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Tem {formatNumber(item.quantity)} · mínimo {formatNumber(item.minQuantity)}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-md px-2 py-1 text-[13px] font-medium ${
                    exhausted
                      ? "bg-[var(--badge-red-bg)] text-[var(--badge-red-text)]"
                      : "bg-[var(--badge-amber-bg)] text-[var(--badge-amber-text)]"
                  }`}
                >
                  {exhausted ? "Esgotado" : "Poucos"}
                </span>
              </div>
            );
          })}
          <Link
            to="/items"
            className="mt-2 inline-flex text-sm font-medium text-[var(--blue-text)] transition-colors duration-150 hover:text-[#8ab6f8]"
          >
            Ver os {formatNumber(totalCount)} títulos →
          </Link>
        </div>
      )}
    </section>
  );
}

export function DashboardCategoryBars({ data, loading }: { data: DashboardCategoryBar[]; loading: boolean }) {
  const maxQuantity = Math.max(...data.map((item) => item.quantidade), 1);

  return (
    <section aria-label="Exemplares por categoria">
      <h2 className="text-base font-semibold text-white">Exemplares por categoria</h2>
      <p className="mt-1 text-[13px] text-[var(--text-secondary)]">Onde está concentrado o seu estoque</p>

      {loading ? (
        <div className="mt-4 space-y-3">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="ih-skeleton h-6 w-full rounded" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <p className="mt-4 text-[13px] text-[var(--text-secondary)]">Nenhuma categoria com exemplares.</p>
      ) : (
        <div className="mt-4 space-y-3">
          {data.map((item) => (
            <div key={item.fullName} className="grid h-6 grid-cols-[80px_1fr_50px] items-center gap-3">
              <span className="truncate text-sm text-[var(--text-secondary)]" title={item.fullName}>
                {item.fullName}
              </span>
              <span className="block h-[7px] overflow-hidden rounded-full bg-[#2a2a2a]">
                <span
                  className="block h-full rounded-full bg-[var(--blue)]"
                  style={{ width: `${(item.quantidade / maxQuantity) * 100}%` }}
                />
              </span>
              <span className="text-right text-sm font-medium text-[var(--text-primary)] tabular-nums">
                {formatNumber(item.quantidade)}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

const MOVEMENT_TYPE_LABELS: Record<StockMovement["type"], { label: string; className: string }> = {
  ENTRADA: { label: "Entrada", className: "text-[var(--green)]" },
  SAIDA: { label: "Saída", className: "text-[var(--amber)]" },
  AJUSTE: { label: "Ajuste", className: "text-[var(--blue-text)]" },
};

export function DashboardMovementList({
  movements,
  loading,
}: {
  movements: StockMovement[];
  loading: boolean;
}) {
  return (
    <section aria-label="Últimas movimentações">
      <h2 className="text-base font-semibold text-white">Últimas movimentações</h2>
      <p className="mt-1 text-[13px] text-[var(--text-secondary)]">O que aconteceu no estoque hoje</p>

      {loading ? (
        <div className="mt-2 space-y-2">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="ih-skeleton h-12 w-full rounded-lg" />
          ))}
        </div>
      ) : movements.length === 0 ? (
        <p className="mt-4 text-[13px] text-[var(--text-secondary)]">Nenhuma movimentação recente.</p>
      ) : (
        <div className="mt-2">
          {movements.map((movement, index) => {
            const type = MOVEMENT_TYPE_LABELS[movement.type] || MOVEMENT_TYPE_LABELS.AJUSTE;
            const itemName = movement.itemName || "Publicação";
            const description =
              movement.type === "AJUSTE"
                ? `${itemName}, ajuste de ${formatNumber(movement.quantity)} exemplares`
                : `${itemName}, ${formatNumber(movement.quantity)} ${
                    movement.quantity === 1 ? "exemplar" : "exemplares"
                  }`;
            return (
              <div
                key={movement.id}
                className={`flex items-center justify-between gap-4 py-3 ${
                  index > 0 ? "border-t border-[var(--divider)]" : ""
                }`}
              >
                <p className="min-w-0 truncate text-[15px]">
                  <span className={type.className}>{type.label}</span>
                  <span className="text-[var(--text-secondary)]"> · </span>
                  {movement.itemId ? (
                    <Link
                      to={`/items/${movement.itemId}`}
                      className="text-[var(--text-primary)] transition-colors duration-150 hover:text-[var(--blue-text)]"
                    >
                      {description}
                    </Link>
                  ) : (
                    <span className="text-[var(--text-primary)]">{description}</span>
                  )}
                </p>
                <time
                  dateTime={movement.createdAt}
                  title={new Date(movement.createdAt).toLocaleString("pt-BR")}
                  className="shrink-0 whitespace-nowrap text-[13px] text-[var(--text-secondary)]"
                >
                  {formatRelativeShort(movement.createdAt)}
                </time>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
