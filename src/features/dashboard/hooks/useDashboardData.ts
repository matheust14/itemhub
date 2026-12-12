import { useEffect, useMemo, useState } from "react";

import {
  getDashboardItemStats,
  listItems,
  listStockMovementsInRange,
  subscribeRecentItems,
  subscribeRecentStockMovements,
} from "@/features/items";
import type { Category, Item, StockMovement } from "@/shared/types";

import type {
  DashboardActivity,
  DashboardCategoryBar,
  DashboardChartPoint,
  DashboardMetrics,
  DashboardOverviewPeriod,
  DashboardPeriodMovementsSummary,
  DashboardStatusSlice,
  DashboardTrendPoint,
} from "../types.js";
import { getDashboardOverviewRange } from "../utils/dashboardDetailRange.js";

const EMPTY_METRICS: DashboardMetrics = {
  totalItems: 0,
  disponivel: 0,
  estoqueBaixo: 0,
  indisponivel: 0,
  totalStockQuantity: 0,
};

function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function useDashboardData(
  refreshKey: number,
  period: DashboardOverviewPeriod,
  categories: Category[],
  customStart = "",
  customEnd = ""
) {
  const [loading, setLoading] = useState(true);
  const [chartsLoading, setChartsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [recentItems, setRecentItems] = useState<Item[]>([]);
  const [recentMovements, setRecentMovements] = useState<StockMovement[]>([]);
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [periodMovements, setPeriodMovements] = useState<StockMovement[]>([]);
  const [previousPeriodMovements, setPreviousPeriodMovements] = useState<StockMovement[]>([]);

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

  const range = useMemo(
    () => getDashboardOverviewRange(period, customStart, customEnd),
    [period, customStart, customEnd]
  );

  useEffect(() => {
    let active = true;
    setChartsLoading(true);

    const itemsPromise = listItems().catch((error) => {
      console.warn("Não foi possível carregar o catálogo completo para gráficos:", error);
      return [] as Item[];
    });

    const movementsPromise = range
      ? Promise.all([
          listStockMovementsInRange(range.start, range.endExclusive),
          listStockMovementsInRange(range.previousStart, range.start),
        ]).catch((error) => {
          console.warn("Não foi possível carregar movimentações do período:", error);
          return [[], []] as [StockMovement[], StockMovement[]];
        })
      : Promise.resolve([[], []] as [StockMovement[], StockMovement[]]);

    void Promise.all([itemsPromise, movementsPromise]).then(([loadedItems, [currMovs, prevMovs]]) => {
      if (!active) return;
      setAllItems(loadedItems);
      setPeriodMovements(currMovs);
      setPreviousPeriodMovements(prevMovs);
      setChartsLoading(false);
    });

    return () => {
      active = false;
    };
  }, [refreshKey, range]);

  const trendData = useMemo<DashboardTrendPoint[]>(() => {
    if (!range) return [];
    const buckets = new Map<string, DashboardTrendPoint>();
    const cursor = new Date(range.start);
    cursor.setHours(0, 0, 0, 0);
    const end = new Date(range.endExclusive.getTime() - 1);
    end.setHours(0, 0, 0, 0);

    const totalDays = Math.max(1, Math.round((end.getTime() - cursor.getTime()) / 86_400_000) + 1);
    const formatOpts: Intl.DateTimeFormatOptions =
      totalDays <= 14 ? { day: "2-digit", month: "2-digit" } : { day: "2-digit", month: "short" };

    while (cursor <= end) {
      const k = dayKey(cursor);
      buckets.set(k, {
        key: k,
        label: cursor.toLocaleDateString("pt-BR", formatOpts),
        entradas: 0,
        saidas: 0,
      });
      cursor.setDate(cursor.getDate() + 1);
    }

    for (const mov of periodMovements) {
      const d = new Date(mov.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const bucket = buckets.get(dayKey(d));
      if (!bucket) continue;
      if (mov.type === "ENTRADA") bucket.entradas += mov.quantity;
      else if (mov.type === "SAIDA") bucket.saidas += mov.quantity;
    }

    return Array.from(buckets.values());
  }, [periodMovements, range]);

  const statusDistribution = useMemo<DashboardStatusSlice[]>(() => {
    const entries: DashboardStatusSlice[] = [
      { status: "DISPONIVEL", name: "Disponíveis", value: metrics.disponivel },
      { status: "ESTOQUE_BAIXO", name: "Abaixo do mínimo", value: metrics.estoqueBaixo },
      { status: "INDISPONIVEL", name: "Esgotados", value: metrics.indisponivel },
    ];
    return entries.filter((entry) => entry.value > 0);
  }, [metrics]);

  const topItems = useMemo<DashboardChartPoint[]>(() => {
    const source = allItems.length > 0 ? allItems : recentItems;
    return [...source]
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 5)
      .map((item) => ({
        name: item.name.length > 16 ? `${item.name.slice(0, 14)}…` : item.name,
        fullName: item.name,
        quantidade: item.quantity,
      }));
  }, [allItems, recentItems]);

  const categoryDistribution = useMemo<DashboardCategoryBar[]>(() => {
    const source = allItems.length > 0 ? allItems : recentItems;
    const categoryNames = new Map(categories.map((cat) => [cat.id, cat.name]));
    const groups = new Map<string, DashboardCategoryBar>();

    for (const item of source) {
      const fullName = categoryNames.get(item.categoryId) || item.category?.name || "Sem categoria";
      const current = groups.get(fullName) || {
        name: fullName.length > 14 ? `${fullName.slice(0, 12)}…` : fullName,
        fullName,
        quantidade: 0,
        titulos: 0,
      };
      current.quantidade += item.quantity;
      current.titulos += 1;
      groups.set(fullName, current);
    }

    return Array.from(groups.values())
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 6);
  }, [allItems, recentItems, categories]);

  const attentionItems = useMemo<Item[]>(() => {
    const source = allItems.length > 0 ? allItems : recentItems;
    return source
      .filter((item) => item.status === "INDISPONIVEL" || item.status === "ESTOQUE_BAIXO")
      .sort((a, b) => {
        if (a.status !== b.status) return a.status === "INDISPONIVEL" ? -1 : 1;
        return a.quantity - b.quantity;
      })
      .slice(0, 6);
  }, [allItems, recentItems]);

  const movementSummary = useMemo<DashboardPeriodMovementsSummary>(() => {
    const quantityFor = (movements: StockMovement[], type: StockMovement["type"]) =>
      movements.reduce((total, movement) => (movement.type === type ? total + movement.quantity : total), 0);
    const currentEntradas = quantityFor(periodMovements, "ENTRADA");
    const currentSaidas = quantityFor(periodMovements, "SAIDA");
    const currentQuantity = currentEntradas + currentSaidas;
    const previousQuantity =
      quantityFor(previousPeriodMovements, "ENTRADA") + quantityFor(previousPeriodMovements, "SAIDA");
    const deltaPercent =
      previousQuantity > 0
        ? Math.round(((currentQuantity - previousQuantity) / previousQuantity) * 100)
        : null;
    return {
      currentCount: periodMovements.length,
      previousCount: previousPeriodMovements.length,
      currentQuantity,
      previousQuantity,
      entradas: currentEntradas,
      saidas: currentSaidas,
      deltaPercent,
    };
  }, [periodMovements, previousPeriodMovements]);

  const activity = useMemo<DashboardActivity[]>(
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
                : "ajustou a quantidade de exemplares",
          createdAt: movement.createdAt,
        })),
      ]
        .sort((first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime())
        .slice(0, 8),
    [recentItems, recentMovements]
  );

  return {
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
    recentMovements,
  };
}
