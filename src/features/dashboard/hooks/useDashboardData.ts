import { useEffect, useMemo, useState } from "react";

import { getDashboardItemStats, subscribeRecentItems, subscribeRecentStockMovements } from "@/features/items";
import type { Item, StockMovement } from "@/shared/types";

import type { DashboardActivity, DashboardChartPoint, DashboardMetrics } from "../types.js";

const EMPTY_METRICS: DashboardMetrics = {
  totalItems: 0,
  disponivel: 0,
  estoqueBaixo: 0,
  indisponivel: 0,
  totalStockQuantity: 0,
};

export function useDashboardData(refreshKey: number) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [metrics, setMetrics] = useState(EMPTY_METRICS);
  const [recentItems, setRecentItems] = useState<Item[]>([]);
  const [recentMovements, setRecentMovements] = useState<StockMovement[]>([]);
  const [chartData, setChartData] = useState<DashboardChartPoint[]>([]);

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
                : "ajustou o estoque",
          createdAt: movement.createdAt,
        })),
      ]
        .sort((first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime())
        .slice(0, 8),
    [recentItems, recentMovements]
  );

  return { loading, loadError, metrics, chartData, activity };
}
