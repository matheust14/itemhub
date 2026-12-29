import type { ReactNode } from "react";
import { lazy, Suspense, useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { RefCubeIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

import type { DashboardOpenDetailHandler } from "../components/DashboardPanels.js";
import {
  DashboardCategoryBars,
  DashboardMovementChart,
  DashboardMovementList,
  DashboardRestockList,
  DashboardSummaryCards,
} from "../components/DashboardPanels.js";
import { useDashboardData } from "../hooks/useDashboardData.js";
import type { DashboardDetailKind, DashboardItemStatus, DashboardOverviewPeriod } from "../types.js";

const DashboardDetail = lazy(() =>
  import("../components/DashboardDetail.js").then((module) => ({
    default: module.DashboardDetail,
  }))
);

interface DetailState {
  kind: DashboardDetailKind;
  itemStatus?: DashboardItemStatus;
  cardKey: string;
}

const PERIOD_OPTIONS: Array<{ id: DashboardOverviewPeriod; label: string }> = [
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "90d", label: "90 dias" },
];

const HOME_TONE = SECTION_TONES.home;

function DashboardSkeleton() {
  return (
    <div className="ih-page" aria-label="Carregando painel">
      <div className="ih-skeleton dashboard-skeleton-title" />
      <div className="ih-skeleton dashboard-skeleton-subtitle" />
      <div className="flex gap-2">
        <div className="ih-skeleton dashboard-skeleton-period" />
        <div className="ih-skeleton dashboard-skeleton-period" />
        <div className="ih-skeleton dashboard-skeleton-period" />
      </div>
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        <div className="ih-skeleton dashboard-skeleton-card md:col-span-2" />
        <div className="ih-skeleton dashboard-skeleton-card" />
        <div className="ih-skeleton dashboard-skeleton-card" />
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="ih-skeleton dashboard-skeleton-panel" />
        <div className="ih-skeleton dashboard-skeleton-panel" />
        <div className="ih-skeleton dashboard-skeleton-panel" />
        <div className="ih-skeleton dashboard-skeleton-panel" />
      </div>
    </div>
  );
}

export function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    categories,
    locations,
    loading: taxonomyLoading,
    error: taxonomyError,
    retry: retryTaxonomy,
  } = useTaxonomy();
  const [refreshKey, setRefreshKey] = useState(0);
  const [period, setPeriod] = useState<DashboardOverviewPeriod>("30d");
  const [detail, setDetail] = useState<DetailState | null>(null);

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

  const openDetail = useCallback<DashboardOpenDetailHandler>((kind, itemStatus, cardKey) => {
    setDetail({
      kind,
      itemStatus,
      cardKey:
        cardKey ??
        (kind === "items" && itemStatus
          ? `items:${itemStatus}`
          : kind === "movements"
            ? "movements:card"
            : kind),
    });
  }, []);

  const closeDetail = useCallback(() => {
    setDetail((current) => {
      if (current) {
        window.requestAnimationFrame(() => {
          document.querySelector<HTMLElement>(`[data-detail-card="${current.cardKey}"]`)?.focus();
        });
      }
      return null;
    });
  }, []);
  const restockCount = metrics.estoqueBaixo + metrics.indisponivel;
  const periodDays = period === "7d" ? 7 : period === "90d" ? 90 : 30;
  const subtitle =
    restockCount === 0
      ? "O estoque está em ordem"
      : `${restockCount} ${restockCount === 1 ? "título precisa" : "títulos precisam"} de reposição`;

  let content: ReactNode;
  if (loadError || taxonomyError) {
    content = (
      <div className="ih-panel" role="alert">
        <p className="text-sm text-danger">{loadError || taxonomyError}</p>
        <button
          type="button"
          className="ih-pill ih-pill--primary mt-3"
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
        <header className="ih-page-head" style={{ color: HOME_TONE.accent }}>
          <div className="ih-page-head-text flex items-center gap-3 min-w-0">
            <span className="ih-page-head-icon shrink-0" aria-hidden="true">
              <RefCubeIcon size={26} strokeWidth={1.7} />
            </span>
            <div className="min-w-0">
              <h1>
                Olá, <span className="dashboard-name">{userName}</span>
              </h1>
              <p className="ih-page-head-sub">{subtitle}</p>
            </div>
          </div>
          <div className="ih-page-head-actions">
            <div
              className="ih-period-pills"
              role="group"
              aria-label="Selecionar período do dashboard"
            >
              {PERIOD_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={period === option.id}
                  onClick={() => setPeriod(option.id)}
                  className={`ih-pill ${period === option.id ? "ih-pill--primary" : ""}`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        <section aria-label="Resumo">
          <DashboardSummaryCards
            metrics={metrics}
            movementSummary={movementSummary}
            periodDays={periodDays}
            onOpenDetail={openDetail}
          />
        </section>

        <section className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-label="Análises">
          <DashboardMovementChart
            data={trendData}
            period={period}
            loading={chartsLoading}
            onOpenDetail={openDetail}
          />
          <DashboardRestockList
            items={attentionItems}
            totalCount={restockCount}
            loading={chartsLoading}
            onOpenDetail={openDetail}
          />
          <DashboardCategoryBars
            data={categoryDistribution}
            loading={chartsLoading}
            onOpenDetail={openDetail}
          />
          <DashboardMovementList
            movements={recentMovements}
            loading={chartsLoading}
            onOpenDetail={openDetail}
          />
        </section>

        <div>
          <Link to="/items" className="ih-pill ih-pill--primary">
            <RefCubeIcon size={17} strokeWidth={1.7} aria-hidden="true" />
            Gerenciar estoque
          </Link>
        </div>

        {detail && (
          <Suspense fallback={null}>
            <DashboardDetail
              kind={detail.kind}
              itemStatus={detail.itemStatus}
              categories={categories}
              locations={locations}
              onClose={closeDetail}
              onNavigate={(path) => {
                setDetail(null);
                navigate(path);
              }}
            />
          </Suspense>
        )}
      </>
    );
  }

  return <div className="ih-page">{content}</div>;
}
