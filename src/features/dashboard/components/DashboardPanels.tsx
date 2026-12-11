import { ArrowUpRight } from "lucide-react";
import type { KeyboardEvent, ReactNode } from "react";
import { useMemo } from "react";
import { Link } from "react-router-dom";

import type { Item, StockMovement } from "@/shared/types";

import type {
  DashboardCategoryBar,
  DashboardDetailKind,
  DashboardItemStatus,
  DashboardMetrics,
  DashboardOverviewPeriod,
  DashboardPeriodMovementsSummary,
  DashboardTrendPoint,
} from "../types.js";

export type DashboardOpenDetailHandler = (
  kind: DashboardDetailKind,
  itemStatus?: DashboardItemStatus,
  cardKey?: string
) => void;

function formatNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

function handleActionKeyDown(event: KeyboardEvent<HTMLElement>, open: () => void) {
  if (event.key !== "Enter" && event.key !== " ") return;
  if ((event.target as HTMLElement).closest("a,button")) return;
  event.preventDefault();
  open();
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

interface PanelProps {
  title: string;
  description: string;
  children: ReactNode;
  onOpenDetail?: () => void;
  detailKey?: string;
}

function Panel({ title, description, children, onOpenDetail, detailKey }: PanelProps) {
  return (
    <section
      className={`dashboard-panel${onOpenDetail ? " dashboard-panel-action" : ""}`}
      aria-label={title}
      data-detail-card={detailKey}
      onClick={onOpenDetail}
    >
      <header className="dashboard-panel-head">
        <div className="dashboard-panel-head-main">
          <h2 className="dashboard-panel-title">{title}</h2>
          <p className="dashboard-panel-desc">{description}</p>
        </div>
        {onOpenDetail && (
          <button
            type="button"
            className="dashboard-panel-open"
            aria-label={`Ver detalhes: ${title}`}
            onClick={(event) => {
              event.stopPropagation();
              onOpenDetail();
            }}
          >
            <ArrowUpRight size={15} aria-hidden="true" />
            <span>Ver detalhes</span>
          </button>
        )}
      </header>
      <div className="dashboard-panel-body">{children}</div>
    </section>
  );
}

function CardActionCta() {
  return (
    <span className="dashboard-card-cta" aria-hidden="true">
      <span className="dashboard-card-cta-label">Ver detalhes</span>
      <ArrowUpRight size={13} />
    </span>
  );
}

export function DashboardSummaryCards({
  metrics,
  movementSummary,
  periodDays,
  onOpenDetail,
}: {
  metrics: DashboardMetrics;
  movementSummary: DashboardPeriodMovementsSummary;
  periodDays: number;
  onOpenDetail?: DashboardOpenDetailHandler;
}) {
  const activeTotal = metrics.disponivel + metrics.estoqueBaixo + metrics.indisponivel;
  const restockCount = metrics.estoqueBaixo + metrics.indisponivel;
  const okPercent = activeTotal > 0 ? (metrics.disponivel / activeTotal) * 100 : 0;
  const lowPercent = activeTotal > 0 ? (metrics.estoqueBaixo / activeTotal) * 100 : 0;
  const emptyPercent = activeTotal > 0 ? (metrics.indisponivel / activeTotal) * 100 : 0;
  const delta = movementSummary.deltaPercent;

  return (
    <>
      <article
        className="dashboard-card dashboard-card-green dashboard-card-action"
        role="button"
        tabIndex={0}
        aria-label="Ver detalhes de estoque em ordem"
        data-detail-card="items:DISPONIVEL"
        onClick={() => onOpenDetail?.("items", "DISPONIVEL")}
        onKeyDown={(event) => handleActionKeyDown(event, () => onOpenDetail?.("items", "DISPONIVEL"))}
      >
        <div className="dashboard-card-head">
          <h3 className="dashboard-card-title">Estoque em ordem</h3>
          <CardActionCta />
        </div>
        <p className="dashboard-card-value">{Math.round(okPercent)}%</p>
        <p className="dashboard-card-sub">
          {formatNumber(metrics.disponivel)} de {formatNumber(activeTotal)} títulos com exemplares suficientes
        </p>
        <div className="dashboard-progress" aria-hidden="true">
          <span className="dashboard-progress-ok" style={{ width: `${okPercent}%` }} />
          <span className="dashboard-progress-low" style={{ width: `${lowPercent}%` }} />
          <span className="dashboard-progress-empty" style={{ width: `${emptyPercent}%` }} />
        </div>
        <div className="dashboard-legend">
          <span className="dashboard-legend-item">
            <i className="dashboard-dot dashboard-dot-ok" aria-hidden="true" />
            Ok
          </span>
          <span className="dashboard-legend-item">
            <i className="dashboard-dot dashboard-dot-low" aria-hidden="true" />
            Poucos
          </span>
          <span className="dashboard-legend-item">
            <i className="dashboard-dot dashboard-dot-empty" aria-hidden="true" />
            Zerado
          </span>
        </div>
      </article>

      <article
        className="dashboard-card dashboard-card-amber dashboard-card-action"
        role="button"
        tabIndex={0}
        aria-label="Ver detalhes de títulos que precisam de reposição"
        data-detail-card="restock"
        onClick={() => onOpenDetail?.("restock")}
        onKeyDown={(event) => handleActionKeyDown(event, () => onOpenDetail?.("restock"))}
      >
        <div className="dashboard-card-head">
          <h3 className="dashboard-card-title">Precisam de reposição</h3>
          <CardActionCta />
        </div>
        <p className="dashboard-card-value">{formatNumber(restockCount)}</p>
        <p className="dashboard-card-sub">títulos para comprar ou repor</p>
        <div className="dashboard-card-sub dashboard-card-sub-stack">
          <p>{formatNumber(metrics.estoqueBaixo)} com poucos exemplares, abaixo do mínimo definido</p>
          <p>{formatNumber(metrics.indisponivel)} sem nenhum exemplar</p>
        </div>
      </article>

      <article
        className="dashboard-card dashboard-card-neutral dashboard-card-action"
        role="button"
        tabIndex={0}
        aria-label="Ver detalhes das movimentações"
        data-detail-card="movements:card"
        onClick={() => onOpenDetail?.("movements")}
        onKeyDown={(event) => handleActionKeyDown(event, () => onOpenDetail?.("movements"))}
      >
        <div className="dashboard-card-head">
          <h3 className="dashboard-card-title">Movimentações</h3>
          <CardActionCta />
        </div>
        <p className="dashboard-card-value dashboard-card-value-white">
          {formatNumber(movementSummary.currentQuantity)}
        </p>
        <p className="dashboard-card-sub dashboard-card-sub-muted">
          entradas e saídas nos últimos {periodDays} dias
        </p>
        <p className="dashboard-card-sub dashboard-card-sub-muted">
          <span className="tabular-nums">
            {formatNumber(movementSummary.entradas)} entradas · {formatNumber(movementSummary.saidas)} saídas
          </span>
        </p>
        <p className="dashboard-delta">
          {delta === null ? (
            <span className="dashboard-delta-muted">Sem base de comparação no período anterior</span>
          ) : (
            <>
              <span className={delta >= 0 ? "dashboard-delta-pos" : "dashboard-delta-neg"}>
                {Math.abs(delta)}% {delta >= 0 ? "a mais" : "a menos"}
              </span>{" "}
              <span>que nos {periodDays} dias anteriores</span>
            </>
          )}
        </p>
        <p className="dashboard-card-foot">
          Estoque total: <strong>{formatNumber(metrics.totalStockQuantity)}</strong> exemplares
        </p>
      </article>
    </>
  );
}

const CHART_PLOT = { left: 14, right: 98, top: 8, bottom: 92 } as const;

function niceStep(maxValue: number): number {
  const target = maxValue / 4;
  const steps = [
    1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1_000, 2_000, 2_500, 5_000, 10_000, 20_000, 25_000, 50_000,
    100_000,
  ];
  return steps.find((step) => step >= target) ?? 100_000;
}

function weekdayShortLabel(dayKey: string): string {
  const [year, month, day] = dayKey.split("-").map(Number);
  if (!year || !month || !day) return dayKey;
  const label = new Date(year, month - 1, day).toLocaleDateString("pt-BR", { weekday: "short" });
  return label.charAt(0).toUpperCase() + label.slice(1).replace(".", "");
}

interface ChartBucket {
  key: string;
  label: string;
  entradas: number;
  saidas: number;
}

function buildChartBuckets(data: DashboardTrendPoint[], period: DashboardOverviewPeriod): ChartBucket[] {
  if (period === "7d") {
    return data.map((point) => ({ ...point, label: weekdayShortLabel(point.key) }));
  }
  const bucketCount = period === "90d" ? 12 : 4;
  const size = Math.max(1, Math.ceil(data.length / bucketCount));
  const buckets: ChartBucket[] = [];
  for (let index = 0; index < data.length; index += size) {
    const chunk = data.slice(index, index + size);
    const bucketIndex = buckets.length + 1;
    buckets.push({
      key: `bucket-${bucketIndex}`,
      label: bucketCount > 8 ? `Sem. ${bucketIndex}` : `Semana ${bucketIndex}`,
      entradas: chunk.reduce((total, point) => total + point.entradas, 0),
      saidas: chunk.reduce((total, point) => total + point.saidas, 0),
    });
  }
  return buckets;
}

export function DashboardMovementChart({
  data,
  period,
  loading,
  onOpenDetail,
}: {
  data: DashboardTrendPoint[];
  period: DashboardOverviewPeriod;
  loading: boolean;
  onOpenDetail?: DashboardOpenDetailHandler;
}) {
  const buckets = useMemo(() => buildChartBuckets(data, period), [data, period]);

  const totals = useMemo(
    () =>
      buckets.reduce(
        (acc, point) => ({
          entradas: acc.entradas + point.entradas,
          saidas: acc.saidas + point.saidas,
        }),
        { entradas: 0, saidas: 0 }
      ),
    [buckets]
  );
  const hasMovements = totals.entradas > 0 || totals.saidas > 0;

  const geometry = useMemo(() => {
    if (!hasMovements || buckets.length === 0) return null;
    const maxValue = Math.max(...buckets.flatMap((point) => [point.entradas, point.saidas]), 1);
    const step = niceStep(maxValue);
    const yMax = Math.max(step, Math.ceil(maxValue / step) * step);
    const ticks = Array.from({ length: Math.floor(yMax / step) + 1 }, (_, index) => index * step);
    const xFor = (index: number) =>
      buckets.length === 1
        ? (CHART_PLOT.left + CHART_PLOT.right) / 2
        : CHART_PLOT.left + (index * (CHART_PLOT.right - CHART_PLOT.left)) / (buckets.length - 1);
    const yFor = (value: number) => CHART_PLOT.bottom - (value / yMax) * (CHART_PLOT.bottom - CHART_PLOT.top);
    const pointsFor = (values: number[]) =>
      values.map((value, index) => ({ x: xFor(index), y: yFor(value), value }));
    return {
      ticks,
      yMax,
      entradasPoints: pointsFor(buckets.map((point) => point.entradas)),
      saidasPoints: pointsFor(buckets.map((point) => point.saidas)),
    };
  }, [hasMovements, buckets]);

  const lastEntradasPoint = geometry?.entradasPoints[geometry.entradasPoints.length - 1];
  const lastSaidasPoint = geometry?.saidasPoints[geometry.saidasPoints.length - 1];

  return (
    <Panel
      title="Exemplares que entraram e saíram"
      description="Total por semana. Quando a linha azul fica acima, o estoque está crescendo."
      detailKey="movements:chart"
      onOpenDetail={onOpenDetail ? () => onOpenDetail("movements", undefined, "movements:chart") : undefined}
    >
      {loading ? (
        <div className="ih-skeleton dashboard-chart-skeleton" />
      ) : !hasMovements || !geometry ? (
        <p className="dashboard-empty">Sem movimentações no período.</p>
      ) : (
        <>
          <div className="dashboard-legend dashboard-legend-chart">
            <span className="dashboard-legend-item">
              <i className="dashboard-swatch dashboard-swatch-entrada" aria-hidden="true" />
              Entradas ({formatNumber(totals.entradas)})
            </span>
            <span className="dashboard-legend-item">
              <i className="dashboard-swatch dashboard-swatch-saida" aria-hidden="true" />
              Saídas ({formatNumber(totals.saidas)})
            </span>
          </div>

          <div className="dashboard-chart-plot">
            <svg
              className="dashboard-chart-svg"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              role="img"
              aria-label="Gráfico de exemplares que entraram e saíram no período"
            >
              <title>Entradas e saídas no período</title>
              {geometry.ticks
                .filter((tick) => tick > 0)
                .map((tick) => {
                  const y = CHART_PLOT.bottom - (tick / geometry.yMax) * (CHART_PLOT.bottom - CHART_PLOT.top);
                  return (
                    <line
                      key={tick}
                      x1={CHART_PLOT.left}
                      x2={CHART_PLOT.right}
                      y1={y}
                      y2={y}
                      stroke="#26314f"
                      strokeWidth="1"
                      vectorEffect="non-scaling-stroke"
                    />
                  );
                })}
              <polyline
                points={geometry.entradasPoints.map((point) => `${point.x},${point.y}`).join(" ")}
                fill="none"
                stroke="#4b8bf5"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <polyline
                points={geometry.saidasPoints.map((point) => `${point.x},${point.y}`).join(" ")}
                fill="none"
                stroke="#ff7a3d"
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
                <span key={tick} className="dashboard-y-label" style={{ top: `${y}%` }}>
                  {formatNumber(tick)}
                </span>
              );
            })}

            {lastEntradasPoint && (
              <span
                className="dashboard-point dashboard-point-entrada"
                style={{ left: `${lastEntradasPoint.x}%`, top: `${lastEntradasPoint.y}%` }}
                aria-hidden="true"
              />
            )}
            {lastSaidasPoint && (
              <span
                className="dashboard-point dashboard-point-saida"
                style={{ left: `${lastSaidasPoint.x}%`, top: `${lastSaidasPoint.y}%` }}
                aria-hidden="true"
              />
            )}
          </div>

          <div className={`dashboard-x-labels${buckets.length > 8 ? " dashboard-x-labels--dense" : ""}`}>
            {buckets.map((point) => (
              <span key={point.key} className="dashboard-x-label">
                {point.label}
              </span>
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

export function DashboardRestockList({
  items,
  totalCount,
  loading,
  onOpenDetail,
}: {
  items: Item[];
  totalCount: number;
  loading: boolean;
  onOpenDetail?: DashboardOpenDetailHandler;
}) {
  return (
    <Panel
      title="Repor primeiro"
      description="Títulos com menos exemplares que o mínimo"
      detailKey="restock:list"
      onOpenDetail={onOpenDetail ? () => onOpenDetail("restock", undefined, "restock:list") : undefined}
    >
      {loading ? (
        <div className="dashboard-list-skeleton">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="ih-skeleton dashboard-skeleton-row" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <p className="dashboard-empty">Nenhum título precisa de reposição.</p>
      ) : (
        <div className="dashboard-list">
          {items.map((item) => {
            const exhausted = item.status === "INDISPONIVEL";
            return (
              <div key={item.id} className="dashboard-list-row">
                <div className="dashboard-list-main">
                  <p className="dashboard-list-title" title={item.name}>
                    {item.name}
                  </p>
                  <p className="dashboard-list-sub">
                    Tem {formatNumber(item.quantity)} · mínimo {formatNumber(item.minQuantity)}
                  </p>
                </div>
                <span className={`dashboard-tag ${exhausted ? "dashboard-tag-red" : "dashboard-tag-amber"}`}>
                  {exhausted ? "Esgotado" : "Poucos"}
                </span>
              </div>
            );
          })}
          <Link to="/items" className="dashboard-panel-link" onClick={(event) => event.stopPropagation()}>
            Ver os {formatNumber(totalCount)} títulos →
          </Link>
        </div>
      )}
    </Panel>
  );
}

export function DashboardCategoryBars({
  data,
  loading,
  onOpenDetail,
}: {
  data: DashboardCategoryBar[];
  loading: boolean;
  onOpenDetail?: DashboardOpenDetailHandler;
}) {
  const maxQuantity = Math.max(...data.map((item) => item.quantidade), 1);

  return (
    <Panel
      title="Exemplares por categoria"
      description="Onde está concentrado o seu estoque"
      detailKey="categories"
      onOpenDetail={onOpenDetail ? () => onOpenDetail("categories", undefined, "categories") : undefined}
    >
      {loading ? (
        <div className="dashboard-list-skeleton">
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="ih-skeleton dashboard-skeleton-row" />
          ))}
        </div>
      ) : data.length === 0 ? (
        <p className="dashboard-empty">Nenhuma categoria com exemplares.</p>
      ) : (
        <div className="dashboard-cat-list">
          {data.map((item) => (
            <div key={item.fullName} className="dashboard-cat-row">
              <span className="dashboard-cat-name" title={item.fullName}>
                {item.fullName}
              </span>
              <span className="dashboard-cat-track">
                <span
                  className="dashboard-cat-fill"
                  style={{ width: `${(item.quantidade / maxQuantity) * 100}%` }}
                />
              </span>
              <span className="dashboard-cat-value">{formatNumber(item.quantidade)}</span>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}

const MOVEMENT_TYPE_LABELS: Record<StockMovement["type"], { label: string; className: string }> = {
  ENTRADA: { label: "Entrada", className: "dashboard-type-entrada" },
  SAIDA: { label: "Saída", className: "dashboard-type-saida" },
  AJUSTE: { label: "Ajuste", className: "dashboard-type-info" },
};

export function DashboardMovementList({
  movements,
  loading,
  onOpenDetail,
}: {
  movements: StockMovement[];
  loading: boolean;
  onOpenDetail?: DashboardOpenDetailHandler;
}) {
  return (
    <Panel
      title="Últimas movimentações"
      description="O que aconteceu no estoque hoje"
      detailKey="movements:list"
      onOpenDetail={onOpenDetail ? () => onOpenDetail("movements", undefined, "movements:list") : undefined}
    >
      {loading ? (
        <div className="dashboard-list-skeleton">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="ih-skeleton dashboard-skeleton-row" />
          ))}
        </div>
      ) : movements.length === 0 ? (
        <p className="dashboard-empty">Nenhuma movimentação recente.</p>
      ) : (
        <div className="dashboard-list">
          {movements.map((movement) => {
            const type = MOVEMENT_TYPE_LABELS[movement.type] || MOVEMENT_TYPE_LABELS.AJUSTE;
            const itemName = movement.itemName || "Publicação";
            const detail =
              movement.type === "AJUSTE"
                ? `, ajuste de ${formatNumber(movement.quantity)} ${
                    movement.quantity === 1 ? "exemplar" : "exemplares"
                  }`
                : `, ${formatNumber(movement.quantity)} ${
                    movement.quantity === 1 ? "exemplar" : "exemplares"
                  }`;
            return (
              <div key={movement.id} className="dashboard-list-row dashboard-movement-row">
                <p className="dashboard-movement-text">
                  <span className={type.className}>{type.label}</span>
                  <span className="dashboard-movement-sep"> · </span>
                  {movement.itemId ? (
                    <Link
                      to={`/items/${movement.itemId}`}
                      className="dashboard-movement-name"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {itemName}
                    </Link>
                  ) : (
                    <span className="dashboard-movement-name">{itemName}</span>
                  )}
                  <span className="dashboard-movement-detail">{detail}</span>
                </p>
                <time
                  dateTime={movement.createdAt}
                  title={new Date(movement.createdAt).toLocaleString("pt-BR")}
                  className="dashboard-movement-time"
                >
                  {formatRelativeShort(movement.createdAt)}
                </time>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
