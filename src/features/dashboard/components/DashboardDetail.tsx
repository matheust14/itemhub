import { ArrowUpRight } from "lucide-react";
import React, { useMemo, useState } from "react";

import { useTheme } from "@/contexts/ThemeContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import { Button, Modal, Skeleton } from "@/shared/components";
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

  const detailFooter =
    !error && !isLoading ? (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-ink-muted">
          A variação compara o número de movimentações com o período imediatamente anterior, de mesma duração.
        </p>
        <Button variant="outline" size="sm" onClick={() => onNavigate(routePath)}>
          {navLabel}
          <ArrowUpRight className="h-4 w-4" />
        </Button>
      </div>
    ) : null;

  return (
    <Modal isOpen onClose={onClose} title={title} size="xl" footer={detailFooter}>
      {!canView ? (
        <div
          role="alert"
          className="rounded-xl border border-danger/30 bg-danger/5 p-5 text-sm text-danger"
        >
          Você não tem permissão para visualizar estes dados.
        </div>
      ) : (
        <div className="space-y-4">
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
              </>
            )
          )}
        </div>
      )}
    </Modal>
  );
};
