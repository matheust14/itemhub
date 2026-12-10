import { CalendarDays } from "lucide-react";
import type { ReactNode } from "react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { useAuth } from "@/hooks/useAuth.js";

import {
  DashboardCategoryBars,
  DashboardMovementChart,
  DashboardMovementList,
  DashboardRestockList,
  DashboardSummaryCards,
} from "../components/DashboardPanels.js";
import { useDashboardData } from "../hooks/useDashboardData.js";
import type { DashboardOverviewPeriod } from "../types.js";

const PERIOD_OPTIONS: Array<{ id: DashboardOverviewPeriod; label: string }> = [
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "90d", label: "90 dias" },
];

function DashboardSkeleton() {
  return (
    <div className="dashboard" aria-label="Carregando painel">
      <div className="ih-skeleton dashboard-skeleton-title" />
      <div className="ih-skeleton dashboard-skeleton-subtitle" />
      <div className="dashboard-controls">
        <div className="ih-skeleton dashboard-skeleton-period" />
        <div className="ih-skeleton dashboard-skeleton-button" />
      </div>
      <div className="dashboard-summary dashboard-skeleton-summary">
        {[0, 1, 2].map((index) => (
          <div key={index} className="ih-skeleton dashboard-skeleton-card" />
        ))}
      </div>
      <div className="dashboard-analyses">
        <div className="dashboard-grid">
          <div className="ih-skeleton dashboard-skeleton-panel" />
          <div className="ih-skeleton dashboard-skeleton-panel" />
        </div>
        <div className="dashboard-grid">
          <div className="ih-skeleton dashboard-skeleton-panel" />
          <div className="ih-skeleton dashboard-skeleton-panel" />
        </div>
      </div>
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const { categories, loading: taxonomyLoading, error: taxonomyError, retry: retryTaxonomy } = useTaxonomy();
  const [refreshKey, setRefreshKey] = useState(0);
  const [period, setPeriod] = useState<DashboardOverviewPeriod>("30d");

  const {
    loading,
    chartsLoading,
    loadError,
    metrics,
    movementSummary,
    trendData,
    categoryDistribution,
    attentionItems,
    recentMovements,
  } = useDashboardData(refreshKey, period, categories);

  const userName = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "Usuário";
  const restockCount = metrics.estoqueBaixo + metrics.indisponivel;
  const periodDays = period === "7d" ? 7 : period === "90d" ? 90 : 30;
  const subtitle =
    restockCount === 0
      ? "Nenhum título precisa de reposição. O estoque está em ordem."
      : `${restockCount} ${restockCount === 1 ? "título precisa" : "títulos precisam"} de reposição. O resto do estoque está em ordem.`;

  let content: ReactNode;
  if (loadError || taxonomyError) {
    content = (
      <div className="dashboard-panel dashboard-state">
        <p role="alert" className="dashboard-state-error">
          {loadError || taxonomyError}
        </p>
        <button
          type="button"
          className="dashboard-state-retry"
          onClick={() => {
            retryTaxonomy();
            setRefreshKey((current) => current + 1);
          }}
        >
          Tentar novamente
        </button>
      </div>
    );
  } else if (loading || taxonomyLoading) {
    content = <DashboardSkeleton />;
  } else {
    content = (
      <>
        <header className="dashboard-header">
          <h1 className="dashboard-title">
            Olá, <span className="dashboard-name">{userName}</span>
          </h1>
          <p className="dashboard-subtitle">{subtitle}</p>
          <div className="dashboard-controls">
            <div className="dashboard-period" role="group" aria-label="Selecionar período do dashboard">
              <span className="dashboard-period-label">
                <CalendarDays size={15} aria-hidden="true" />
                Período
              </span>
              <span className="dashboard-period-divider" aria-hidden="true" />
              {PERIOD_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={period === option.id}
                  onClick={() => setPeriod(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <Link to="/items" className="dashboard-manage">
              Gerenciar estoque
            </Link>
          </div>
        </header>

        <section className="dashboard-summary" aria-label="Resumo">
          <DashboardSummaryCards
            metrics={metrics}
            movementSummary={movementSummary}
            periodDays={periodDays}
          />
        </section>

        <section className="dashboard-analyses" aria-label="Análises">
          <div className="dashboard-grid">
            <DashboardMovementChart data={trendData} period={period} loading={chartsLoading} />
            <DashboardRestockList items={attentionItems} totalCount={restockCount} loading={chartsLoading} />
          </div>
          <div className="dashboard-grid">
            <DashboardCategoryBars data={categoryDistribution} loading={chartsLoading} />
            <DashboardMovementList movements={recentMovements} loading={chartsLoading} />
          </div>
        </section>
      </>
    );
  }

  return <div className="dashboard">{content}</div>;
}
