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

export interface InventoryChatHistoryEntry {
  role: "user" | "assistant";
  content: string;
}

export interface InventoryChatReply {
  reply: string;
  model?: string | null;
  generatedAt?: string;
}

export function sendInventoryChatMessage(
  prompt: string,
  history: InventoryChatHistoryEntry[] = [],
  signal?: AbortSignal
): Promise<InventoryChatReply> {
  return vercelRequest<InventoryChatReply>("/api/estoque/analise-ia", {
    method: "POST",
    body: jsonBody({ prompt, history }),
    signal,
  });
}
