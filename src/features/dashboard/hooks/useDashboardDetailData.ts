import { useEffect, useState } from "react";

import { listItems, listStockMovementsInRange } from "@/features/items";
import type { Item, StockMovement } from "@/shared/types";

import type { DashboardDetailRange } from "../types.js";

export type { DashboardDetailRange } from "../types.js";

export function useDashboardDetailData(
  canView: boolean,
  range: DashboardDetailRange | null,
  retryKey: number
) {
  const [items, setItems] = useState<Item[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [itemsError, setItemsError] = useState("");
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [previousMovements, setPreviousMovements] = useState<StockMovement[]>([]);
  const [movementsLoading, setMovementsLoading] = useState(true);
  const [movementsError, setMovementsError] = useState("");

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
    void Promise.all([
      listStockMovementsInRange(range.start, range.endExclusive),
      listStockMovementsInRange(range.previousStart, range.start),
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

  return {
    items,
    itemsLoading,
    itemsError,
    movements,
    previousMovements,
    movementsLoading,
    movementsError,
  };
}
