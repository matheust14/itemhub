import React, { useState } from "react";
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

export const Dashboard: React.FC = () => {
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
      ? "Nenhum título precisa de reposição. O acervo está em ordem."
      : `${restockCount} ${restockCount === 1 ? "título precisa" : "títulos precisam"} de reposição. O resto do acervo está em ordem.`;

  if (loadError || taxonomyError) {
    return (
      <div className="dashboard-overview mx-auto w-full max-w-[750px]">
        <div className="rounded-2xl border border-[var(--border-panel)] bg-[var(--bg-panel)] p-5">
          <p className="text-sm text-[var(--red)]">{loadError || taxonomyError}</p>
          <button
            type="button"
            onClick={() => {
              retryTaxonomy();
              setRefreshKey((current) => current + 1);
            }}
            className="mt-4 rounded-[10px] bg-[var(--blue)] px-3.5 py-[7px] text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[#3d8ef0]"
          >
            Tentar novamente
          </button>
        </div>
      </div>
    );
  }

  if (loading || taxonomyLoading) {
    return (
      <div className="dashboard-overview mx-auto w-full max-w-[750px]">
        <div
          className="rounded-2xl border border-[var(--border-panel)] bg-[var(--bg-panel)] p-5"
          aria-label="Carregando painel"
        >
          <div className="ih-skeleton h-6 w-44 rounded" />
          <div className="ih-skeleton mt-2 h-4 w-80 max-w-full rounded" />
          <div className="mt-[14px] flex flex-wrap gap-2.5">
            <div className="ih-skeleton h-9 w-56 rounded-[10px]" />
            <div className="ih-skeleton h-9 w-36 rounded-[10px]" />
          </div>
          <div className="mt-6 grid grid-cols-1 gap-3 min-[700px]:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <div key={index} className="ih-skeleton h-44 rounded-2xl" />
            ))}
          </div>
          <div className="mt-6 grid grid-cols-1 gap-6 min-[700px]:grid-cols-[1.55fr_1fr] min-[700px]:gap-[35px]">
            <div className="ih-skeleton h-64 rounded-2xl" />
            <div className="ih-skeleton h-64 rounded-2xl" />
          </div>
          <div className="my-6 h-px bg-[var(--divider)]" />
          <div className="grid grid-cols-1 gap-6 min-[700px]:grid-cols-2">
            <div className="ih-skeleton h-56 rounded-2xl" />
            <div className="ih-skeleton h-56 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-overview mx-auto w-full max-w-[750px]">
      <div className="rounded-2xl border border-[var(--border-panel)] bg-[var(--bg-panel)] p-5">
        <header>
          <h1 className="text-[19px] font-semibold leading-tight">
            <span className="text-[var(--text-primary)]">Olá, </span>
            <span className="text-[var(--blue-text)]">{userName}</span>
          </h1>
          <p className="mt-1 text-[13px] text-[var(--text-secondary)]">{subtitle}</p>

          <div className="mt-[14px] flex flex-wrap items-center gap-2.5">
            <span className="text-[13px] text-[var(--text-secondary)]">Período:</span>
            <div
              role="group"
              aria-label="Selecionar período do dashboard"
              className="inline-flex items-center gap-0.5 rounded-[10px] bg-[var(--neutral-bg)] p-[3px]"
            >
              {PERIOD_OPTIONS.map((option) => {
                const active = period === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPeriod(option.id)}
                    className={`rounded-lg px-3 py-1.5 text-[13px] transition-colors duration-150 ${
                      active
                        ? "bg-[#1c1c1c] font-semibold text-white"
                        : "font-normal text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <Link
              to="/items"
              className="rounded-[10px] bg-[#f2f2f2] px-3.5 py-[7px] text-[13px] font-medium text-[#1a1a1a] transition-colors duration-150 hover:bg-white"
            >
              Gerenciar estoque
            </Link>
          </div>
        </header>

        <section className="mt-6 grid grid-cols-1 gap-3 min-[700px]:grid-cols-3" aria-label="Resumo">
          <DashboardSummaryCards
            metrics={metrics}
            movementSummary={movementSummary}
            periodDays={periodDays}
          />
        </section>

        <section className="mt-6 grid grid-cols-1 gap-6 min-[700px]:grid-cols-[1.55fr_1fr] min-[700px]:gap-[35px]">
          <DashboardMovementChart data={trendData} loading={chartsLoading} />
          <DashboardRestockList items={attentionItems} totalCount={restockCount} loading={chartsLoading} />
        </section>

        <div className="my-6 h-px bg-[var(--divider)]" aria-hidden="true" />

        <section className="grid grid-cols-1 gap-6 min-[700px]:grid-cols-2">
          <DashboardCategoryBars data={categoryDistribution} loading={chartsLoading} />
          <DashboardMovementList movements={recentMovements} loading={loading} />
        </section>
      </div>
    </div>
  );
};
