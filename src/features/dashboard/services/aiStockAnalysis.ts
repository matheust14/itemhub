import { backendRequest, jsonBody, vercelRequest } from "@/services/backend.js";

export type StockAnalysisPeriod = 7 | 30 | 365;
export type StockAnalysisPriority = "LOW" | "MEDIUM" | "HIGH";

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

export function requestAiStockAnalysis(periodDays: StockAnalysisPeriod): Promise<AiStockAnalysis> {
  const request = import.meta.env.DEV ? backendRequest : vercelRequest;
  return request<AiStockAnalysis>("/api/ai/stock-analysis", {
    method: "POST",
    body: jsonBody({ periodDays }),
  });
}
