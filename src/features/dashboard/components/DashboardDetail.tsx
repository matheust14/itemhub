import { motion } from "framer-motion";
import { ArrowUpRight, X } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";

import { useTheme } from "@/contexts/ThemeContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import { Button, Skeleton } from "@/shared/components";
import type { Category, Location } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

import { useDashboardDetailChartData } from "../hooks/useDashboardDetailChartData.js";
import { useDashboardDetailData } from "../hooks/useDashboardDetailData.js";
import type { DashboardDetailKind, DashboardDetailPeriod, DashboardItemStatus } from "../types.js";
import { getDashboardDetailPresentation } from "../utils/dashboardDetailPresentation.js";
import { dateInputValue, getDashboardDetailRange } from "../utils/dashboardDetailRange.js";
import { DashboardDetailCharts } from "./DashboardDetailCharts.js";
import { DashboardDetailControls } from "./DashboardDetailControls.js";
import { DashboardDetailItems } from "./DashboardDetailItems.js";

export type { DashboardDetailKind } from "../types.js";

interface DashboardDetailProps {
  kind: DashboardDetailKind;
  itemStatus?: DashboardItemStatus;
  categories: Category[];
  locations: Location[];
  onClose: () => void;
  onNavigate: (path: string) => void;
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
  const [period, setPeriod] = useState<DashboardDetailPeriod>("30d");
  const initialToday = dateInputValue(new Date());
  const initialStartDate = new Date();
  initialStartDate.setDate(initialStartDate.getDate() - 30);
  const [customStart, setCustomStart] = useState(dateInputValue(initialStartDate));
  const [customEnd, setCustomEnd] = useState(initialToday);
  const [categoryId, setCategoryId] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const range = useMemo(
    () => getDashboardDetailRange(period, customStart, customEnd),
    [customEnd, customStart, period]
  );
  const { items, itemsLoading, itemsError, movements, previousMovements, movementsLoading, movementsError } =
    useDashboardDetailData(canView, range, retryKey);
  const {
    filteredItems,
    filteredMovements,
    groupedItems,
    statusData,
    movementTypeData,
    movementTimeline,
    change,
  } = useDashboardDetailChartData({
    kind,
    itemStatus,
    categoryId,
    items,
    movements,
    previousMovements,
    categories,
    locations,
    range,
  });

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

  const { title, totalLabel, total, chartTitle, routePath, navLabel } = getDashboardDetailPresentation({
    kind,
    itemStatus,
    categoryId,
    filteredItems,
    filteredMovementCount: filteredMovements.length,
    items,
    categories,
    locations,
  });
  const isLoading = itemsLoading || movementsLoading;
  const error = itemsError || movementsError;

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
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/75 backdrop-blur-lg sm:items-center sm:p-4"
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 sm:pb-6">
          {!canView ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger/5 p-5 text-sm text-danger"
            >
              Você não tem permissão para visualizar estes dados.
            </div>
          ) : (
            <>
              <DashboardDetailControls
                period={period}
                categoryId={categoryId}
                categories={categories}
                customStart={customStart}
                customEnd={customEnd}
                total={total}
                totalLabel={totalLabel}
                movementCount={filteredMovements.length}
                movementChange={change}
                hasValidRange={Boolean(range)}
                onPeriodChange={setPeriod}
                onCategoryChange={setCategoryId}
                onCustomStartChange={setCustomStart}
                onCustomEndChange={setCustomEnd}
              />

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
                    <DashboardDetailCharts
                      isMovementView={kind === "movements"}
                      chartTitle={chartTitle}
                      movementTimeline={movementTimeline}
                      groupedItems={groupedItems}
                      statusData={statusData}
                      movementTypeData={movementTypeData}
                      chartTheme={chartTheme}
                      tooltipContentStyle={tooltipContentStyle}
                    />

                    <DashboardDetailItems items={filteredItems} movements={filteredMovements} kind={kind} />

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
