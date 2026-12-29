import { useMemo } from "react";

import type { Category, Item, Location, StockMovement } from "@/shared/types";

import type {
  DashboardChartRow,
  DashboardDetailKind,
  DashboardDetailRange,
  DashboardItemStatus,
  DashboardMovementChange,
  DashboardMovementChartRow,
  DashboardMovementFlowRow,
} from "../types.js";
import { DASHBOARD_STATUS_LABELS } from "../types.js";

function movementChange(current: number, previous: number): DashboardMovementChange {
  if (current === 0 && previous === 0) {
    return { label: "Sem movimentações", positive: false, neutral: true };
  }
  if (previous === 0) {
    return { label: current === 0 ? "0%" : "Novo período", positive: current > 0 };
  }
  const percentage = Math.round(((current - previous) / previous) * 100);
  return { label: `${percentage > 0 ? "+" : ""}${percentage}%`, positive: percentage >= 0 };
}

interface UseDashboardDetailChartDataOptions {
  kind: DashboardDetailKind;
  itemStatus?: DashboardItemStatus;
  categoryId: string;
  items: Item[];
  movements: StockMovement[];
  previousMovements: StockMovement[];
  categories: Category[];
  locations: Location[];
  range: DashboardDetailRange | null;
}

export function useDashboardDetailChartData({
  kind,
  itemStatus,
  categoryId,
  items,
  movements,
  previousMovements,
  categories,
  locations,
  range,
}: UseDashboardDetailChartDataOptions) {
  const filteredItems = useMemo(
    () =>
      items.filter((item) => {
        if (categoryId && item.categoryId !== categoryId) return false;
        if (kind === "restock") return item.status === "ESTOQUE_BAIXO" || item.status === "INDISPONIVEL";
        return !itemStatus || item.status === itemStatus;
      }),
    [categoryId, itemStatus, items, kind]
  );
  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items]);
  const filteredMovements = useMemo(
    () =>
      movements.filter((movement) => {
        if (!categoryId) return true;
        return itemById.get(movement.itemId)?.categoryId === categoryId;
      }),
    [categoryId, itemById, movements]
  );
  const filteredPreviousMovements = useMemo(
    () =>
      previousMovements.filter((movement) => {
        if (!categoryId) return true;
        return itemById.get(movement.itemId)?.categoryId === categoryId;
      }),
    [categoryId, itemById, previousMovements]
  );
  const categoryNameById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.name])),
    [categories]
  );
  const locationNameById = useMemo(
    () => new Map(locations.map((location) => [location.id, location.name])),
    [locations]
  );

  const groupedItems = useMemo(() => {
    const grouped = new Map<string, DashboardChartRow>();
    for (const item of filteredItems) {
      const id = kind === "locations" ? item.locationId : item.categoryId;
      const label =
        kind === "locations"
          ? item.location?.name || locationNameById.get(id) || "Sem estante"
          : item.category?.name || categoryNameById.get(id) || "Sem categoria";
      const row = grouped.get(id || label) || { name: label, count: 0, quantity: 0 };
      row.count += 1;
      row.quantity += item.quantity;
      grouped.set(id || label, row);
    }
    return [...grouped.values()].sort((first, second) => second.quantity - first.quantity).slice(0, 12);
  }, [categoryNameById, filteredItems, kind, locationNameById]);

  const statusData = useMemo(() => {
    const counts = new Map<DashboardItemStatus, number>();
    for (const item of filteredItems) counts.set(item.status, (counts.get(item.status) || 0) + 1);
    return [...counts.entries()].map(([status, count]) => ({ name: DASHBOARD_STATUS_LABELS[status], count }));
  }, [filteredItems]);
  const movementTypeData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const movement of filteredMovements) {
      counts.set(movement.type, (counts.get(movement.type) || 0) + 1);
    }
    return [...counts.entries()].map(([name, count]) => ({ name, count }));
  }, [filteredMovements]);
  const movementTimeline = useMemo(() => {
    const useMonth = range && range.endExclusive.getTime() - range.start.getTime() > 90 * 24 * 60 * 60 * 1000;
    const grouped = new Map<string, DashboardMovementChartRow>();
    for (const movement of filteredMovements) {
      const date = new Date(movement.createdAt);
      if (!Number.isFinite(date.getTime())) continue;
      const key = useMonth ? date.toISOString().slice(0, 7) : date.toISOString().slice(0, 10);
      const label = useMonth
        ? date.toLocaleDateString("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" })
        : date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
      const row = grouped.get(key) || { key, label, movementCount: 0, netQuantity: 0 };
      row.movementCount += 1;
      row.netQuantity += (movement.nextQuantity || 0) - (movement.prevQuantity || 0);
      grouped.set(key, row);
    }
    return [...grouped.values()].sort((first, second) => first.key.localeCompare(second.key));
  }, [filteredMovements, range]);

  const movementFlow = useMemo(() => {
    const useMonth = range && range.endExclusive.getTime() - range.start.getTime() > 90 * 24 * 60 * 60 * 1000;
    const grouped = new Map<string, DashboardMovementFlowRow>();
    for (const movement of filteredMovements) {
      const date = new Date(movement.createdAt);
      if (!Number.isFinite(date.getTime())) continue;
      const key = useMonth ? date.toISOString().slice(0, 7) : date.toISOString().slice(0, 10);
      const label = useMonth
        ? date.toLocaleDateString("pt-BR", { month: "short", year: "2-digit", timeZone: "UTC" })
        : date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "UTC" });
      const row = grouped.get(key) || { key, label, entradas: 0, saidas: 0 };
      const delta =
        movement.prevQuantity !== undefined && movement.nextQuantity !== undefined
          ? movement.nextQuantity - movement.prevQuantity
          : movement.type === "SAIDA"
            ? -movement.quantity
            : movement.quantity;
      if (movement.type === "SAIDA") {
        row.saidas += Math.abs(delta);
      } else {
        row.entradas += Math.max(0, delta);
        if (movement.type === "AJUSTE" && delta < 0) row.saidas += -delta;
      }
      grouped.set(key, row);
    }
    return [...grouped.values()].sort((first, second) => first.key.localeCompare(second.key));
  }, [filteredMovements, range]);

  return {
    filteredItems,
    filteredMovements,
    groupedItems,
    statusData,
    movementTypeData,
    movementTimeline,
    movementFlow,
    change: movementChange(filteredMovements.length, filteredPreviousMovements.length),
  };
}
