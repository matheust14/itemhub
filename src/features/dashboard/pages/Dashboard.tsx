import { AnimatePresence } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  FileText,
  History,
  Layers,
  MapPin,
  Package,
  RefreshCw,
  Tags,
  TrendingUp,
  XCircle,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { useTheme } from "@/contexts/ThemeContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import {
  getDashboardItemStats,
  subscribeRecentItems,
  subscribeRecentStockMovements,
} from "@/services/items.js";
import { Button, Card, EmptyState, MetricSquareCard, Skeleton } from "@/shared/components";
import type { Item, StockMovement } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

import { DashboardDetail, type DashboardDetailKind } from "../components/DashboardDetail.js";

function formatRelativeTime(value: string): string {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "data indisponível";
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  const absoluteSeconds = Math.abs(seconds);
  if (absoluteSeconds < 60) return formatter.format(seconds, "second");
  if (absoluteSeconds < 3600) return formatter.format(Math.round(seconds / 60), "minute");
  if (absoluteSeconds < 86400) return formatter.format(Math.round(seconds / 3600), "hour");
  return formatter.format(Math.round(seconds / 86400), "day");
}

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { resolvedTheme } = useTheme();
  const {
    categories,
    locations,
    loading: taxonomyLoading,
    error: taxonomyError,
    retry: retryTaxonomy,
  } = useTaxonomy();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [metrics, setMetrics] = useState({
    totalItems: 0,
    disponivel: 0,
    estoqueBaixo: 0,
    indisponivel: 0,
    totalStockQuantity: 0,
  });
  const [recentItems, setRecentItems] = useState<Item[]>([]);
  const [recentMovements, setRecentMovements] = useState<StockMovement[]>([]);
  const [chartData, setChartData] = useState<Array<{ name: string; fullName: string; quantidade: number }>>(
    []
  );

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    const pending = new Set(["stats", "movements", "items"]);
    const markReady = (key: string) => {
      pending.delete(key);
      if (pending.size === 0) setLoading(false);
    };
    const handleError = (key: string, label: string, error: Error) => {
      console.error(`Falha ao sincronizar ${label} no painel:`, error);
      setLoadError("Não foi possível sincronizar os dados do painel. Verifique a conexão e tente novamente.");
      markReady(key);
    };

    const updateStats = () => {
      getDashboardItemStats()
        .then((stats) => {
          setMetrics({
            totalItems: stats.totalItems,
            disponivel: stats.available,
            estoqueBaixo: stats.lowStock,
            indisponivel: stats.unavailable,
            totalStockQuantity: stats.totalQuantity,
          });
          markReady("stats");
        })
        .catch((error: unknown) =>
          handleError(
            "stats",
            "estoque",
            error instanceof Error ? error : new Error("Falha ao carregar os totais.")
          )
        );
    };
    let statsTimer = 0;
    const scheduleStatsRefresh = () => {
      window.clearTimeout(statsTimer);
      statsTimer = window.setTimeout(updateStats, 300);
    };
    const unsubscribeItems = subscribeRecentItems(
      (items) => {
        setRecentItems(items);
        const data = items
          .map((item) => ({
            name: item.name.length > 14 ? `${item.name.substring(0, 12)}…` : item.name,
            fullName: item.name,
            quantidade: item.quantity,
          }))
          .sort((a, b) => b.quantidade - a.quantidade)
          .slice(0, 7);

        setChartData(data);
        markReady("items");
        scheduleStatsRefresh();
      },
      (error) => handleError("items", "publicações", error)
    );
    const unsubscribeMovements = subscribeRecentStockMovements(
      (movements) => {
        setRecentMovements(movements);
        markReady("movements");
      },
      (error) => handleError("movements", "movimentações", error)
    );
    return () => {
      window.clearTimeout(statsTimer);
      unsubscribeItems();
      unsubscribeMovements();
    };
  }, [refreshKey]);

  const detailParam = searchParams.get("detail");
  const detailKind: DashboardDetailKind | null =
    detailParam === "items" ||
    detailParam === "stock" ||
    detailParam === "categories" ||
    detailParam === "locations" ||
    detailParam === "movements"
      ? detailParam
      : null;
  const statusParam = searchParams.get("detailStatus");
  const detailItemStatus =
    statusParam === "DISPONIVEL" ||
    statusParam === "ESTOQUE_BAIXO" ||
    statusParam === "INDISPONIVEL" ||
    statusParam === "INATIVO"
      ? statusParam
      : undefined;
  const openDetail = (kind: DashboardDetailKind, status?: string) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("detail", kind);
    if (status) nextParams.set("detailStatus", status);
    else nextParams.delete("detailStatus");
    setSearchParams(nextParams, { preventScrollReset: true });
  };
  const closeDetail = useCallback(() => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("detail");
    nextParams.delete("detailStatus");
    setSearchParams(nextParams, { replace: true, preventScrollReset: true });
  }, [searchParams, setSearchParams]);

  const activity = useMemo(
    () =>
      [
        ...recentItems.map((item) => ({
          id: `item-${item.id}`,
          itemId: item.id,
          itemName: item.name,
          userName: item.updatedByName || item.createdByName || "Usuário desconhecido",
          action:
            item.updatedAt && item.updatedAt !== item.createdAt ? "atualizou o item" : "cadastrou o item",
          createdAt: item.updatedAt || item.createdAt,
        })),
        ...recentMovements.map((movement) => ({
          id: `movement-${movement.id}`,
          itemId: movement.itemId,
          itemName: movement.itemName || "item",
          userName: movement.userName || "Usuário desconhecido",
          action:
            movement.type === "ENTRADA"
              ? "registrou uma entrada"
              : movement.type === "SAIDA"
                ? "registrou uma saída"
                : "ajustou o estoque",
          createdAt: movement.createdAt,
        })),
      ]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 8),
    [recentItems, recentMovements]
  );

  const chartTheme = designTokens.charts[resolvedTheme];
  const userName = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "Usuário";

  if (loadError || taxonomyError) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm text-danger font-medium">{loadError || taxonomyError}</p>
        <Button
          variant="primary"
          size="sm"
          className="mt-4"
          onClick={() => {
            retryTaxonomy();
            setRefreshKey((current) => current + 1);
          }}
        >
          <RefreshCw className="h-4 w-4" />
          Tentar novamente
        </Button>
      </Card>
    );
  }

  const total = metrics.totalItems || 1;
  const pctDisponivel = Math.round((metrics.disponivel / total) * 100);
  const pctBaixo = Math.round((metrics.estoqueBaixo / total) * 100);
  const pctIndisponivel = Math.round((metrics.indisponivel / total) * 100);

  if (loading || taxonomyLoading) {
    return (
      <div className="space-y-6" aria-label="Carregando painel">
        <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
          <div className="space-y-2">
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-10 w-36 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-40 w-full rounded-2xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Skeleton className="h-64 lg:col-span-2 w-full rounded-2xl" />
          <Skeleton className="h-64 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-60 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink tracking-tight">
            Olá, <span className="text-primary-text">{userName}</span>
          </h1>
          <p className="text-xs text-ink-secondary mt-1">
            Visão geral da literatura teocrática e dos insumos do Salão do Reino.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => setRefreshKey((current) => current + 1)}
            aria-label="Atualizar indicadores"
            title="Atualizar indicadores"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Link
            to="/items"
            className="h-10 px-4 bg-primary hover:bg-primary-hover text-white rounded-xl text-sm font-medium motion-fast inline-flex items-center gap-2 shadow-ih-xs"
          >
            <span>Gerenciar acervo</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricSquareCard
          title="Publicações"
          value={metrics.totalItems}
          badgeText="Total"
          badgeVariant="primary"
          icon={<Package className="w-4 h-4" />}
          subtitle="Títulos no acervo"
          progressPercent={100}
          onClick={() => openDetail("items")}
          trendText="100% catalogados"
          footerActionText="Abrir gráficos →"
        />

        <MetricSquareCard
          title="Disponíveis"
          value={metrics.disponivel}
          badgeText="Regular"
          badgeVariant="success"
          icon={<CheckCircle2 className="w-4 h-4" />}
          subtitle="Saldo regular"
          progressPercent={pctDisponivel}
          onClick={() => openDetail("items", "DISPONIVEL")}
          trendText={`${pctDisponivel}% do acervo`}
          footerActionText="Abrir gráficos →"
        />

        <MetricSquareCard
          title="Estoque baixo"
          value={metrics.estoqueBaixo}
          badgeText="Alerta"
          badgeVariant="warning"
          icon={<AlertTriangle className="w-4 h-4" />}
          subtitle="Abaixo do mínimo"
          progressPercent={pctBaixo}
          onClick={() => openDetail("items", "ESTOQUE_BAIXO")}
          trendText={`${pctBaixo}% em alerta`}
          footerActionText="Abrir gráficos →"
        />

        <MetricSquareCard
          title="Esgotados"
          value={metrics.indisponivel}
          badgeText="Zerado"
          badgeVariant="danger"
          icon={<XCircle className="w-4 h-4" />}
          subtitle="Sem exemplares"
          progressPercent={pctIndisponivel}
          onClick={() => openDetail("items", "INDISPONIVEL")}
          trendText={`${pctIndisponivel}% zerados`}
          footerActionText="Abrir gráficos →"
        />

        <div className="sm:col-span-2 lg:col-span-1">
          <MetricSquareCard
            title="Exemplares"
            value={metrics.totalStockQuantity}
            unit="un"
            badgeText="Físico"
            badgeVariant="accent"
            icon={<Layers className="w-4 h-4" />}
            subtitle="Volume no salão"
            progressPercent={Math.min(100, Math.round((metrics.totalStockQuantity / 1000) * 100))}
            trendText="Total de cópias"
            onClick={() => openDetail("stock")}
            footerActionText="Abrir gráficos →"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <Card className="lg:col-span-2 flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="font-display font-semibold text-sm text-ink flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary-text" />
                Estoque dos itens atualizados recentemente
              </h3>
              <p className="text-xs text-ink-muted mt-0.5">
                Comparativo de volume físico dos títulos mais recentes
              </p>
            </div>
            <span className="text-[11px] bg-surface-muted px-2.5 py-1 rounded-full text-ink-secondary font-medium border border-line">
              Tempo real
            </span>
          </div>

          <div className="w-full h-52 bg-surface-muted/40 rounded-xl border border-line p-3">
            {chartData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-ink-muted">
                Sem dados suficientes para exibir o gráfico.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: chartTheme.tooltipBg,
                      border: `1px solid ${chartTheme.tooltipBorder}`,
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: chartTheme.tooltipText,
                      boxShadow: "var(--ih-shadow-md)",
                    }}
                    itemStyle={{ color: chartTheme.palette[0], fontWeight: 600 }}
                    cursor={{ fill: chartTheme.cursorFill }}
                    formatter={(value: any) => [Number(value).toLocaleString("pt-BR"), "Exemplares"]}
                    labelFormatter={(_, props) => props[0]?.payload?.fullName || ""}
                  />
                  <Bar dataKey="quantidade" radius={[6, 6, 0, 0]} maxBarSize={44}>
                    {chartData.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={chartTheme.palette[index % chartTheme.palette.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="flex flex-col justify-between">
          <div>
            <h3 className="font-display font-semibold text-sm text-ink flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary-text" />
              Acesso rápido
            </h3>
            <p className="text-xs text-ink-muted mt-0.5 mb-4">Atalhos para as rotinas principais</p>
          </div>

          <div className="grid grid-cols-2 gap-3 my-auto">
            <button
              type="button"
              onClick={() => openDetail("categories")}
              className="min-h-[44px] p-3.5 text-left bg-surface-muted/50 hover:bg-surface-muted active:scale-[0.98] border border-line hover:border-line-strong rounded-xl group motion-fast touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <Tags className="w-4 h-4 text-primary-text mb-2" />
              <span className="text-sm font-semibold text-ink block tabular-nums">{categories.length}</span>
              <span className="text-xs text-ink-secondary">Categorias</span>
            </button>

            <button
              type="button"
              onClick={() => openDetail("locations")}
              className="min-h-[44px] p-3.5 text-left bg-surface-muted/50 hover:bg-surface-muted active:scale-[0.98] border border-line hover:border-line-strong rounded-xl group motion-fast touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <MapPin className="w-4 h-4 text-accent mb-2" />
              <span className="text-sm font-semibold text-ink block tabular-nums">{locations.length}</span>
              <span className="text-xs text-ink-secondary">Estantes</span>
            </button>

            <button
              type="button"
              onClick={() => openDetail("movements")}
              className="min-h-[44px] p-3.5 text-left bg-surface-muted/50 hover:bg-surface-muted active:scale-[0.98] border border-line hover:border-line-strong rounded-xl group motion-fast touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            >
              <History className="w-4 h-4 text-success mb-2" />
              <span className="text-sm font-semibold text-ink block">Movimentações</span>
              <span className="text-xs text-ink-secondary">Entradas e saídas</span>
            </button>

            <Link
              to="/reports"
              className="p-3.5 bg-surface-muted/50 hover:bg-surface-muted border border-line hover:border-line-strong rounded-xl group motion-fast"
            >
              <FileText className="w-4 h-4 text-warning mb-2" />
              <span className="text-sm font-semibold text-ink block">Relatórios PDF</span>
              <span className="text-xs text-ink-secondary">Inventário &amp; CSV</span>
            </Link>
          </div>
        </Card>
      </div>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display font-semibold text-sm text-ink">Atividade recente</h3>
            <p className="text-xs text-ink-muted mt-0.5">Últimos cadastros, edições e movimentações</p>
          </div>
          <Link to="/movements" className="text-xs text-primary-text hover:underline font-medium">
            Ver movimentações →
          </Link>
        </div>

        <div className="divide-y divide-line">
          {activity.length === 0 ? (
            <EmptyState
              icon={<History className="w-5 h-5" />}
              title="Nenhuma atividade registrada"
              description="As movimentações e cadastros recentes aparecerão aqui."
            />
          ) : (
            activity.map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between gap-4 py-3 first:pt-1 last:pb-1"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm text-ink-secondary">
                    <span className="font-semibold text-ink">{entry.userName}</span> {entry.action} em{" "}
                    <Link
                      to={`/items/${entry.itemId}`}
                      className="font-semibold text-primary-text hover:underline"
                    >
                      {entry.itemName}
                    </Link>
                  </p>
                  <time
                    dateTime={entry.createdAt}
                    title={new Date(entry.createdAt).toLocaleString("pt-BR")}
                    className="text-xs text-ink-muted"
                  >
                    {formatRelativeTime(entry.createdAt)}
                  </time>
                </div>
                <History className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              </div>
            ))
          )}
        </div>
      </Card>

      <AnimatePresence>
        {detailKind && (
          <DashboardDetail
            key={`${detailKind}-${detailItemStatus || "all"}`}
            kind={detailKind}
            itemStatus={detailItemStatus}
            categories={categories}
            locations={locations}
            onClose={closeDetail}
            onNavigate={navigate}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
