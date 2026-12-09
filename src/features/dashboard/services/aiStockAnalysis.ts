import { listItems, listStockMovementsInRange } from "@/features/items";
import { backendRequest, jsonBody, vercelRequest } from "@/services/backend.js";
import type { Item } from "@/shared/types";

export type StockAnalysisPeriod = 7 | 30 | 365;
export type StockAnalysisPriority = "LOW" | "MEDIUM" | "HIGH";

interface StockAnalysisMetrics {
  totalItems: number;
  totalQuantity: number;
  available: number;
  lowStock: number;
  unavailable: number;
  statuses: Record<string, number>;
  categories: Array<{ name: string; itemCount: number; quantity: number }>;
  movementTimeline: Array<{ date: string; ENTRADA: number; SAIDA: number; AJUSTE: number }>;
}

export interface StockAnalysisObservation {
  title: string;
  detail: string;
  priority: StockAnalysisPriority;
}

export interface AiStockAnalysis {
  summary: string;
  observations: StockAnalysisObservation[];
  periodDays: StockAnalysisPeriod;
  generatedAt: string;
}

async function loadStockAnalysisMetrics(periodDays: StockAnalysisPeriod): Promise<StockAnalysisMetrics> {
  const end = new Date();
  const start = new Date(end.getTime() - periodDays * 24 * 60 * 60 * 1_000);
  const [items, movements] = await Promise.all([listItems(), listStockMovementsInRange(start, end)]);
  const categories = new Map<string, { name: string; itemCount: number; quantity: number }>();
  const statuses: Record<string, number> = {};

  for (const item of items) {
    statuses[item.status] = (statuses[item.status] || 0) + 1;
    const categoryName = item.category?.name || "Geral";
    const category = categories.get(categoryName) || { name: categoryName, itemCount: 0, quantity: 0 };
    category.itemCount += 1;
    category.quantity += item.quantity;
    categories.set(categoryName, category);
  }

  const timeline = new Map<string, { date: string; ENTRADA: number; SAIDA: number; AJUSTE: number }>();
  for (const movement of movements) {
    const date = movement.createdAt.slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const point = timeline.get(date) || { date, ENTRADA: 0, SAIDA: 0, AJUSTE: 0 };
    point[movement.type] += movement.quantity;
    timeline.set(date, point);
  }

  const countStatus = (status: Item["status"]) => statuses[status] || 0;
  return {
    totalItems: items.length,
    totalQuantity: items.reduce((total, item) => total + item.quantity, 0),
    available: countStatus("DISPONIVEL"),
    lowStock: countStatus("ESTOQUE_BAIXO"),
    unavailable: countStatus("INDISPONIVEL"),
    statuses,
    categories: [...categories.values()]
      .sort((first, second) => second.quantity - first.quantity)
      .slice(0, 30),
    movementTimeline: [...timeline.values()].sort((first, second) => first.date.localeCompare(second.date)),
  };
}

export function requestAiStockAnalysis(periodDays: StockAnalysisPeriod): Promise<AiStockAnalysis> {
  if (import.meta.env.DEV) {
    return backendRequest<AiStockAnalysis>("/api/ai/stock-analysis", {
      method: "POST",
      body: jsonBody({ periodDays }),
    });
  }

  return loadStockAnalysisMetrics(periodDays).then((metrics) =>
    vercelRequest<AiStockAnalysis>("/api/ai/stock-analysis", {
      method: "POST",
      body: jsonBody({ periodDays, metrics }),
    })
  );
}
