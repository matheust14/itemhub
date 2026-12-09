import { motion } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useTheme } from "@/contexts/ThemeContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import type { Category, Item, Location, StockMovement } from "@/services/api.js";
import { listItems, listStockMovementsInRange } from "@/services/items.js";
import { Button, Skeleton } from "@/shared/components";
import { designTokens } from "@/theme/tokens.js";

export type DashboardDetailKind = "items" | "stock" | "categories" | "locations" | "movements";

interface DashboardDetailProps {
  kind: DashboardDetailKind;
  itemStatus?: Item["status"];
  categories: Category[];
  locations: Location[];
  onClose: () => void;
  onNavigate: (path: string) => void;
}

type Period = "7d" | "30d" | "12m" | "custom";
type Range = { start: Date; endExclusive: Date; previousStart: Date };
type ChartRow = { name: string; count: number; quantity: number };
type MovementRow = { key: string; label: string; movementCount: number; netQuantity: number };

const STATUS_LABELS: Record<Item["status"], string> = {
  DISPONIVEL: "Disponíveis",
  ESTOQUE_BAIXO: "Estoque baixo",
  INDISPONIVEL: "Esgotados",
  INATIVO: "Inativos",
};

function dateInputValue(date: Date): string {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return localDate.toISOString().slice(0, 10);
}

function parseDateInput(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function getRange(period: Period, customStart: string, customEnd: string): Range | null {
  const now = new Date();
  let start: Date;
  let endExclusive: Date;
  if (period === "custom") {
    const parsedStart = parseDateInput(customStart);
    const parsedEnd = parseDateInput(customEnd);
    if (!parsedStart || !parsedEnd || parsedEnd < parsedStart) return null;
    start = parsedStart;
    endExclusive = new Date(parsedEnd);
    endExclusive.setDate(endExclusive.getDate() + 1);
  } else {
    start = new Date(now);
    if (period === "7d") start.setDate(start.getDate() - 7);
    else if (period === "30d") start.setDate(start.getDate() - 30);
    else start.setFullYear(start.getFullYear() - 1);
    endExclusive = new Date(now.getTime() + 1);
  }
  const duration = endExclusive.getTime() - start.getTime();
  return { start, endExclusive, previousStart: new Date(start.getTime() - duration) };
}

function movementChange(current: number, previous: number): { label: string; positive: boolean } {
  if (previous === 0) {
    return { label: current === 0 ? "0%" : "Novo período", positive: current > 0 };
  }
  const percentage = Math.round(((current - previous) / previous) * 100);
  return { label: `${percentage > 0 ? "+" : ""}${percentage}%`, positive: percentage >= 0 };
}

function chartLabel(value: string, maxLength = 16): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

export const DashboardDetail: React.FC<DashboardDetailProps> = ({
  kind,
  itemStatus,
  categories,
  locations,
  onClose,
  onNavigate,
}) => {
  const canView = usePermission("view");
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];
  const [period, setPeriod] = useState<Period>("30d");
  const initialToday = dateInputValue(new Date());
  const initialStartDate = new Date();
  initialStartDate.setDate(initialStartDate.getDate() - 30);
  const [customStart, setCustomStart] = useState(dateInputValue(initialStartDate));
  const [customEnd, setCustomEnd] = useState(initialToday);
  const [categoryId, setCategoryId] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [itemsError, setItemsError] = useState("");
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [previousMovements, setPreviousMovements] = useState<StockMovement[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(true);
  const [movementsError, setMovementsError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const range = useMemo(() => getRange(period, customStart, customEnd), [customEnd, customStart, period]);

  useEffect(() => {
    if (!canView) {
      setItemsLoading(false);
      return;
    }
    let active = true;
    setItemsLoading(true);
    setItemsError("");
    void listItems()
      .then((result) => {
        if (active) setItems(result);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Falha ao carregar os dados do gráfico:", error);
        setItemsError(
          "Não foi possível carregar os dados do gráfico. Verifique a conexão e tente novamente."
        );
      })
      .finally(() => {
        if (active) setItemsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canView, retryKey]);

  useEffect(() => {
    if (!canView) {
      setMovementsLoading(false);
      return;
    }
    if (!range) {
      setMovements([]);
      setPreviousMovements([]);
      setMovementsError("");
      setMovementsLoading(false);
      return;
    }
    let active = true;
    setMovementsLoading(true);
    setMovementsError("");
    const previousEnd = range.start;
    void Promise.all([
      listStockMovementsInRange(range.start, range.endExclusive),
      listStockMovementsInRange(range.previousStart, previousEnd),
    ])
      .then(([current, previous]) => {
        if (!active) return;
        setMovements(current);
        setPreviousMovements(previous);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error("Falha ao carregar as movimentações do gráfico:", error);
        setMovementsError(
          "Não foi possível carregar as movimentações. Verifique a conexão e tente novamente."
        );
      })
      .finally(() => {
        if (active) setMovementsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canView, range, retryKey]);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex='-1'])"
        )
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const filteredItems = useMemo(
    () =>
      items.filter(
        (item) =>
          (!categoryId || item.categoryId === categoryId) && (!itemStatus || item.status === itemStatus)
      ),
    [categoryId, itemStatus, items]
  );
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const filteredMovements = useMemo(
    () =>
      movements.filter((movement) => {
        if (!categoryId) return true;
        return itemById.get(movement.itemId)?.categoryId === categoryId;
      }),
    [categoryId, itemById, movements]
  );
  const filteredPreviousMovements = useMemo(
    () =>
      previousMovements.filter((movement) => {
        if (!categoryId) return true;
        return itemById.get(movement.itemId)?.categoryId === categoryId;
      }),
    [categoryId, itemById, previousMovements]
  );
  const categoryNameById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories]
  );
  const locationNameById = useMemo(
    () => new Map(locations.map((location) => [location.id, location.name])),
    [locations]
  );

  const groupedItems = useMemo(() => {
    const grouped = new Map<string, ChartRow>();
    for (const item of filteredItems) {
      const id = kind === "locations" ? item.locationId : item.categoryId;
      const label =
        kind === "locations"
          ? item.location?.name || locationNameById.get(id) || "Sem estante"
          : item.category?.name || categoryNameById.get(id) || "Sem categoria";
      const row = grouped.get(id || label) || { name: label, count: 0, quantity: 0 };
      row.count += 1;
      row.quantity += item.quantity;
      grouped.set(id || label, row);
    }
    return [...grouped.values()].sort((first, second) => second.quantity - first.quantity).slice(0, 12);
  }, [categoryNameById, filteredItems, kind, locationNameById]);

  const statusData = useMemo(() => {
    const counts = new Map<Item["status"], number>();
    for (const item of filteredItems) counts.set(item.status, (counts.get(item.status) || 0) + 1);
    return [...counts.entries()].map(([status, count]) => ({ name: STATUS_LABELS[status], count }));
  }, [filteredItems]);
  const movementTypeData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const movement of filteredMovements) {
      counts.set(movement.type, (counts.get(movement.type) || 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [filteredMovements]);
  const movementTimeline = useMemo(() => {
    const useMonth = range && range.endExclusive.getTime() - range.start.getTime() > 90 * 24 * 60 * 60 * 1000;
    const grouped = new Map<string, MovementRow>();
    for (const movement of filteredMovements) {
      const date = new Date(movement.createdAt);
      if (!Number.isFinite(date.getTime())) continue;
      const key = useMonth ? date.toISOString().slice(0, 7) : date.toISOString().slice(0, 10);
      const label = useMonth
        ? date.toLocaleDateString("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" })
        : date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
      const row = grouped.get(key) || { key, label, movementCount: 0, netQuantity: 0 };
      row.movementCount += 1;
      row.netQuantity += (movement.nextQuantity || 0) - (movement.prevQuantity || 0);
      grouped.set(key, row);
    }
    return [...grouped.values()].sort((first, second) => first.key.localeCompare(second.key));
  }, [filteredMovements, range]);

  const change = movementChange(filteredMovements.length, filteredPreviousMovements.length);
  const title =
    kind === "items"
      ? itemStatus
        ? STATUS_LABELS[itemStatus]
        : "Publicações"
      : kind === "stock"
        ? "Exemplares"
        : kind === "categories"
          ? "Categorias"
          : kind === "locations"
            ? "Estantes"
            : "Movimentações";
  const totalLabel =
    kind === "items"
      ? "Publicações no acervo"
      : kind === "stock"
        ? "Exemplares cadastrados"
        : kind === "categories"
          ? "Categorias cadastradas"
          : kind === "locations"
            ? "Estantes cadastradas"
            : "Movimentações no período";
  const total =
    kind === "items"
      ? filteredItems.length
      : kind === "stock"
        ? filteredItems.reduce((sum, item) => sum + item.quantity, 0)
        : kind === "categories"
          ? categories.filter((category) => !categoryId || category.id === categoryId).length
          : kind === "locations"
            ? locations.filter(
                (location) =>
                  !categoryId ||
                  items.some((item) => item.locationId === location.id && item.categoryId === categoryId)
              ).length
            : filteredMovements.length;
  const isLoading = itemsLoading || movementsLoading;
  const error = itemsError || movementsError;
  const chartTitle =
    kind === "movements"
      ? "Movimentações ao longo do tempo"
      : kind === "locations"
        ? "Exemplares por estante"
        : "Exemplares por categoria";
  const routePath =
    kind === "categories"
      ? "/categories"
      : kind === "locations"
        ? "/locations"
        : kind === "movements"
          ? "/movements"
          : kind === "items" && itemStatus
            ? `/items?status=${encodeURIComponent(itemStatus)}`
            : "/items";
  const navLabel =
    kind === "categories"
      ? "Abrir categorias"
      : kind === "locations"
        ? "Abrir estantes"
        : kind === "movements"
          ? "Abrir movimentações"
          : "Abrir acervo";

  const tooltipContentStyle = {
    backgroundColor: chartTheme.tooltipBg,
    border: `1px solid ${chartTheme.tooltipBorder}`,
    borderRadius: "12px",
    fontSize: "12px",
    color: chartTheme.tooltipText,
    boxShadow: "var(--ih-shadow-md)",
  };

  return (
    <motion.div
      key="dashboard-detail"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        ref={dialogRef}
        initial={{ opacity: 0, y: 24, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.99 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dashboard-detail-title"
        className="flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-ih-lg sm:max-h-[88dvh] sm:max-w-4xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">Painel detalhado</p>
            <h2 id="dashboard-detail-title" className="truncate font-display text-lg font-bold text-ink">
              {title}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-muted hover:text-ink active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          {!canView ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger/5 p-5 text-sm text-danger"
            >
              Você não tem permissão para visualizar estes dados.
            </div>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="space-y-1 text-xs font-medium text-ink-secondary">
                    Período
                    <select
                      value={period}
                      onChange={(event) => setPeriod(event.target.value as Period)}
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
                      onChange={(event) => setCategoryId(event.target.value)}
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
                          onChange={(event) => setCustomStart(event.target.value)}
                          className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/40"
                        />
                      </label>
                      <label className="space-y-1 text-xs font-medium text-ink-secondary">
                        Até
                        <input
                          type="date"
                          value={customEnd}
                          min={customStart}
                          onChange={(event) => setCustomEnd(event.target.value)}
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
                      change.positive ? "text-success" : "text-danger"
                    }`}
                  >
                    {change.label}
                  </p>
                  <p className="text-xs text-ink-muted">
                    {filteredMovements.length.toLocaleString("pt-BR")} neste período
                  </p>
                </div>
              </div>

              {!range && (
                <div
                  role="alert"
                  className="rounded-xl border border-warning/30 bg-warning/5 p-4 text-sm text-ink-secondary"
                >
                  Escolha um intervalo de datas válido para carregar os gráficos.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-sm text-danger sm:flex-row sm:items-center sm:justify-between"
                >
                  <span>{error}</span>
                  <Button variant="outline" size="sm" onClick={() => setRetryKey((current) => current + 1)}>
                    Tentar novamente
                  </Button>
                </div>
              )}

              {isLoading ? (
                <div className="grid gap-4 lg:grid-cols-2" aria-label="Carregando gráficos">
                  <Skeleton className="h-72 w-full rounded-2xl" />
                  <Skeleton className="h-72 w-full rounded-2xl" />
                </div>
              ) : (
                !error && (
                  <>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <section className="rounded-2xl border border-line bg-surface p-4">
                        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-semibold text-ink">{chartTitle}</h3>
                            <p className="text-xs text-ink-muted">
                              {kind === "movements"
                                ? "Contagem e variação líquida de exemplares"
                                : "Quantidade atual cadastrada"}
                            </p>
                          </div>
                        </div>
                        <div className="h-60 w-full">
                          {kind === "movements" ? (
                            movementTimeline.length === 0 ? (
                              <div className="flex h-full items-center justify-center text-center text-sm text-ink-muted">
                                Nenhuma movimentação neste período.
                              </div>
                            ) : (
                              <ResponsiveContainer width="100%" height="100%">
                                <LineChart
                                  data={movementTimeline}
                                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                                >
                                  <CartesianGrid
                                    strokeDasharray="3 3"
                                    vertical={false}
                                    stroke={chartTheme.grid}
                                  />
                                  <XAxis
                                    dataKey="label"
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                                  />
                                  <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                                  />
                                  <Tooltip contentStyle={tooltipContentStyle} />
                                  <Legend />
                                  <Line
                                    type="monotone"
                                    dataKey="movementCount"
                                    name="Movimentações"
                                    stroke={chartTheme.palette[0]}
                                    strokeWidth={2.5}
                                    dot={false}
                                  />
                                  <Line
                                    type="monotone"
                                    dataKey="netQuantity"
                                    name="Variação líquida"
                                    stroke={chartTheme.palette[1]}
                                    strokeWidth={2}
                                    dot={false}
                                  />
                                </LineChart>
                              </ResponsiveContainer>
                            )
                          ) : groupedItems.length === 0 ? (
                            <div className="flex h-full items-center justify-center text-center text-sm text-ink-muted">
                              Nenhum item para exibir com os filtros selecionados.
                            </div>
                          ) : (
                            <ResponsiveContainer width="100%" height="100%">
                              <BarChart
                                data={groupedItems}
                                margin={{ top: 8, right: 8, left: -18, bottom: 18 }}
                              >
                                <CartesianGrid
                                  strokeDasharray="3 3"
                                  vertical={false}
                                  stroke={chartTheme.grid}
                                />
                                <XAxis
                                  dataKey="name"
                                  interval={0}
                                  angle={-18}
                                  textAnchor="end"
                                  height={48}
                                  axisLine={false}
                                  tickLine={false}
                                  tick={{ fill: chartTheme.axisTick, fontSize: 10 }}
                                  tickFormatter={(value: string) => chartLabel(value, 14)}
                                />
                                <YAxis
                                  axisLine={false}
                                  tickLine={false}
                                  tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                                />
                                <Tooltip contentStyle={tooltipContentStyle} />
                                <Legend />
                                <Bar
                                  dataKey="quantity"
                                  name="Exemplares"
                                  fill={chartTheme.palette[0]}
                                  radius={[6, 6, 0, 0]}
                                  maxBarSize={42}
                                />
                                <Bar
                                  dataKey="count"
                                  name="Títulos"
                                  fill={chartTheme.palette[1]}
                                  radius={[6, 6, 0, 0]}
                                  maxBarSize={42}
                                />
                              </BarChart>
                            </ResponsiveContainer>
                          )}
                        </div>
                      </section>

                      <section className="rounded-2xl border border-line bg-surface p-4">
                        <h3 className="text-sm font-semibold text-ink">
                          {kind === "movements" ? "Distribuição por tipo" : "Distribuição por situação"}
                        </h3>
                        <p className="mb-3 text-xs text-ink-muted">
                          {kind === "movements"
                            ? "Movimentações no período selecionado"
                            : "Quantidade atual de títulos"}
                        </p>
                        <div className="h-60 w-full">
                          {(kind === "movements" ? movementTypeData : statusData).length === 0 ? (
                            <div className="flex h-full items-center justify-center text-center text-sm text-ink-muted">
                              Sem dados para exibir a distribuição.
                            </div>
                          ) : (
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={kind === "movements" ? movementTypeData : statusData}
                                  dataKey="count"
                                  nameKey="name"
                                  cx="50%"
                                  cy="46%"
                                  innerRadius={56}
                                  outerRadius={86}
                                  paddingAngle={3}
                                >
                                  {(kind === "movements" ? movementTypeData : statusData).map(
                                    (entry, index) => (
                                      <Cell
                                        key={entry.name}
                                        fill={chartTheme.palette[index % chartTheme.palette.length]}
                                      />
                                    )
                                  )}
                                </Pie>
                                <Tooltip contentStyle={tooltipContentStyle} />
                                <Legend />
                              </PieChart>
                            </ResponsiveContainer>
                          )}
                        </div>
                      </section>
                    </div>

                    <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
                      <p className="text-xs text-ink-muted">
                        A variação compara o número de movimentações com o período imediatamente anterior, de
                        mesma duração.
                      </p>
                      <Button variant="outline" size="sm" onClick={() => onNavigate(routePath)}>
                        {navLabel}
                        <ArrowUpRight className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )
              )}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};
