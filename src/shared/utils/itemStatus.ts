import type { ItemStatus } from "@/shared/types";

export function calculateItemStatus(quantity: number, minimum: number, storedStatus?: string): ItemStatus {
  if (storedStatus === "INATIVO") return "INATIVO";
  if (quantity <= 0) return "INDISPONIVEL";
  if (quantity <= minimum) return "ESTOQUE_BAIXO";
  return "DISPONIVEL";
}
