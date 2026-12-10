import { AnimatePresence } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Layers,
  Package,
  RefreshCw,
  XCircle,
} from "lucide-react";
import React, { useCallback, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { useTheme } from "@/contexts/ThemeContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { Button, Card, Input, MetricSquareCard, PageHeader, Skeleton } from "@/shared/components";
import { designTokens } from "@/theme/tokens.js";

import { AiStockAnalysisCard } from "../components/AiStockAnalysisCard.js";
import { DashboardDetail } from "../components/DashboardDetail.js";
import {
  DashboardAttentionList,
  DashboardCategoryChart,
  DashboardRecentActivity,
  DashboardStatusChart,
  DashboardTopItemsChart,
  DashboardTrendChart,
} from "../components/DashboardPanels.js";
import { useDashboardData } from "../hooks/useDashboardData.js";
import type { DashboardDetailKind, DashboardOverviewPeriod } from "../types.js";
import { dateInputValue } from "../utils/dashboardDetailRange.js";

const PERIOD_OPTIONS: Array<{ id: DashboardOverviewPeriod; label: string }> = [
  { id: "7d", label: "7d" },
  { id: "30d", label: "30d" },
  { id: "90d", label: "90d" },
  { id: "custom", label: "Personalizado" },
];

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
  const [refreshKey, setRefreshKey] = useState(0);
  const [period, setPeriod] = useState<DashboardOverviewPeriod>("30d");
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return dateInputValue(d);
  });
  const [customEnd, setCustomEnd] = useState(() => dateInputValue(new Date()));

  const {
    loading,
    chartsLoading,
    loadError,
    metrics,
    movementSummary,
    trendData,
    statusDistribution,
    topItems,
    categoryDistribution,
    attentionItems,
    activity,
  } = useDashboardData(refreshKey, period, customStart, customEnd, categories);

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

  const userName = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "Usuário";
  const chartTheme = designTokens.charts[resolvedTheme];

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
            <Skeleton className="h-10 w-52 rounded-xl" />
            <Skeleton className="h-10 w-36 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-36 w-full rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Skeleton className="h-72 lg:col-span-2 w-full rounded-xl" />
          <Skeleton className="h-72 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  const delta = movementSummary.deltaPercent;
  const movementTrendText =
    delta === null
      ? `${movementSummary.previousCount.toLocaleString("pt-BR")} no período ant.`
      : `${delta >= 0 ? "↑ +" : "↓ "}${delta}% vs. período ant.`;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Olá, ${userName}`}
        description="Visão geral do Estoque, das movimentações e da disponibilidade de exemplares."
        secondaryActions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Selecionar período do dashboard"
              className="inline-flex items-center rounded-xl border border-line bg-surface p-1 gap-0.5"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriod(opt.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-medium motion-fast ${
                      active
                        ? "bg-primary text-white shadow-ih-xs"
                        : "text-ink-secondary hover:text-ink hover:bg-surface-muted"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <Button
              variant="outline"
              size="md"
              onClick={() => setRefreshKey((current) => current + 1)}
              aria-label="Atualizar indicadores"
              title="Atualizar indicadores"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        }
        primaryAction={
          <Link
            to="/items"
            className="h-10 px-4 bg-primary hover:bg-primary-hover text-white rounded-xl text-sm font-medium motion-fast inline-flex items-center gap-2 shadow-ih-xs"
          >
            <span>Gerenciar Estoque</span>
            <ArrowUpRight className="w-4 h-4" />
          </Link>
        }
      />

      {period === "custom" && (
        <Card className="p-4 flex flex-col sm:flex-row items-end gap-3">
          <div className="w-full sm:w-48">
            <Input
              label="Data inicial"
              type="date"
              value={customStart}
              onChange={(e) => setCustomStart(e.target.value)}
            />
          </div>
          <div className="w-full sm:w-48">
            <Input
              label="Data final"
              type="date"
              value={customEnd}
              onChange={(e) => setCustomEnd(e.target.value)}
            />
          </div>
        </Card>
      )}

      {/* Linha superior: 5 KPIs principais */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricSquareCard
          title="Publicações"
          value={metrics.totalItems}
          badgeText="Estoque"
          badgeVariant="primary"
          icon={<Package className="w-4 h-4" />}
          subtitle="Títulos catalogados"
          progressPercent={100}
          onClick={() => openDetail("items")}
          trendText="100% cadastrados"
          footerActionText="Explorar →"
        />

        <MetricSquareCard
          title="Disponíveis"
          value={metrics.disponivel}
          badgeText="Regular"
          badgeVariant="success"
          icon={<CheckCircle2 className="w-4 h-4" />}
          subtitle="Acima do mínimo"
          progressPercent={pctDisponivel}
          onClick={() => openDetail("items", "DISPONIVEL")}
          trendText={`${pctDisponivel}% das publicações`}
          footerActionText="Ver itens →"
        />

        <MetricSquareCard
          title="Abaixo do mínimo"
          value={metrics.estoqueBaixo}
          badgeText="Alerta"
          badgeVariant="warning"
          icon={<AlertTriangle className="w-4 h-4" />}
          subtitle="Abaixo do mínimo"
          progressPercent={pctBaixo}
          onClick={() => openDetail("items", "ESTOQUE_BAIXO")}
          trendText={`${pctBaixo}% em alerta`}
          footerActionText="Repor →"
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
          footerActionText="Ver zerados →"
        />

        <div className="sm:col-span-2 lg:col-span-1">
          <MetricSquareCard
            title="Movimentações"
            value={movementSummary.currentCount}
            badgeText={period === "custom" ? "Período" : period}
            badgeVariant="accent"
            icon={
              delta !== null && delta < 0 ? (
                <ArrowDownRight className="w-4 h-4" />
              ) : (
                <Activity className="w-4 h-4" />
              )
            }
            subtitle={`Quantidade em estoque: ${metrics.totalStockQuantity.toLocaleString("pt-BR")} un.`}
            progressPercent={Math.min(100, movementSummary.currentCount * 4)}
            trendText={movementTrendText}
            onClick={() => openDetail("movements")}
            footerActionText="Analisar →"
          />
        </div>
      </div>

      {/* Grade hierárquica de gráficos: principal (2 cols) + distribuição de status (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-stretch">
        <DashboardTrendChart data={trendData} chartTheme={chartTheme} loading={chartsLoading} />
        <DashboardStatusChart
          data={statusDistribution}
          chartTheme={chartTheme}
          loading={chartsLoading}
          onSelectStatus={(status) => navigate(`/items?status=${encodeURIComponent(status)}`)}
        />
      </div>

      {/* Gráficos secundários: Top 5 e Categorias */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <DashboardTopItemsChart data={topItems} chartTheme={chartTheme} loading={chartsLoading} />
        <DashboardCategoryChart data={categoryDistribution} chartTheme={chartTheme} loading={chartsLoading} />
      </div>

      {/* Atenção necessária + Atividade recente */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <DashboardAttentionList items={attentionItems} loading={chartsLoading} />
        <DashboardRecentActivity activity={activity} />
      </div>

      {/* Card compacto de atalho para análise e métricas */}
      <div className="grid grid-cols-1 gap-4">
        <AiStockAnalysisCard />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/40 px-4 py-3 text-xs text-ink-secondary">
        <span className="inline-flex items-center gap-2">
          <Layers className="w-4 h-4 text-primary-text" />
          <strong className="text-ink tabular-nums">{categories.length}</strong> categorias e{" "}
          <strong className="text-ink tabular-nums">{locations.length}</strong> estantes mapeadas
        </span>
        <div className="flex gap-3">
          <button type="button" onClick={() => openDetail("categories")} className="text-primary-text hover:underline font-medium">
            Ver categorias
          </button>
          <button type="button" onClick={() => openDetail("locations")} className="text-primary-text hover:underline font-medium">
            Ver estantes
          </button>
        </div>
      </div>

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
