import { type DocumentData, Timestamp } from "firebase/firestore";

import type { Item, StockMovement } from "@/shared/types";

function asDate(value: unknown): Date {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  if (typeof value === "string" || typeof value === "number") return new Date(value);
  return new Date(0);
}

function timestampRevision(value: unknown): string | undefined {
  return value instanceof Timestamp ? `${value.seconds}:${value.nanoseconds}` : undefined;
}

function calculateStatus(quantity: number, minimum: number, storedStatus?: string): Item["status"] {
  if (storedStatus === "INATIVO") return "INATIVO";
  if (quantity <= 0) return "INDISPONIVEL";
  if (quantity <= minimum) return "ESTOQUE_BAIXO";
  return "DISPONIVEL";
}

export function toItem(id: string, data: DocumentData): Item {
  const quantity = Number(data.quantidade ?? 0);
  const minQuantity = Number(data.quantidadeMinima ?? 0);
  const categoryId = String(data.categoriaId ?? "");
  const locationId = String(data.localizacaoId ?? "");
  const categoryName = String(data.categoria ?? "Geral");
  const locationName = String(data.localizacao ?? "Estante");

  return {
    id,
    name: String(data.nome ?? ""),
    code: String(data.code ?? ""),
    description: typeof data.descricao === "string" ? data.descricao : undefined,
    categoryId,
    category: { id: categoryId, name: categoryName },
    locationId,
    location: { id: locationId, name: locationName },
    quantity,
    minQuantity,
    unit: String(data.unidade ?? "exemplares"),
    status: calculateStatus(quantity, minQuantity, data.status),
    price: typeof data.preco === "number" ? data.preco : undefined,
    supplier: typeof data.fornecedor === "string" ? data.fornecedor : undefined,
    imageUrl: typeof data.imagemUrl === "string" ? data.imagemUrl : undefined,
    createdBy: String(data.criadoPor ?? ""),
    createdByName: typeof data.criadoPorNome === "string" ? data.criadoPorNome : undefined,
    updatedBy: typeof data.atualizadoPor === "string" ? data.atualizadoPor : undefined,
    updatedByName: typeof data.atualizadoPorNome === "string" ? data.atualizadoPorNome : undefined,
    updatedAt: data.atualizadoEm ? asDate(data.atualizadoEm).toISOString() : undefined,
    revision: timestampRevision(data.atualizadoEm),
    createdAt: asDate(data.criadoEm).toISOString(),
  };
}

export function toStockMovement(id: string, data: DocumentData): StockMovement {
  return {
    id,
    itemId: String(data.itemId ?? ""),
    itemName: String(data.itemName ?? "Publicação"),
    quantity: Number(data.quantity ?? 0),
    prevQuantity: Number(data.prevQuantity ?? 0),
    nextQuantity: Number(data.nextQuantity ?? 0),
    type: data.type,
    reason: String(data.reason ?? ""),
    userId: String(data.criadoPor ?? ""),
    userName: String(data.userName ?? "Usuário"),
    createdAt: asDate(data.criadoEm).toISOString(),
  };
}
