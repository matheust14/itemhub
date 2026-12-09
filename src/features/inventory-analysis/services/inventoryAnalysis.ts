import { jsonBody, vercelRequest } from "@/services/backend.js";

import type { InventoryAnalysisSnapshot } from "../types.js";

export function getInventoryAnalysis(): Promise<InventoryAnalysisSnapshot> {
  return vercelRequest<InventoryAnalysisSnapshot>("/api/estoque/analise-ia", { method: "GET" });
}

export function generateInventoryAnalysis(force = false): Promise<InventoryAnalysisSnapshot> {
  return vercelRequest<InventoryAnalysisSnapshot>("/api/estoque/analise-ia", {
    method: "POST",
    body: jsonBody(force ? { force: true } : {}),
  });
}
