import {
  collection,
  type DocumentData,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  startAfter,
  Timestamp,
  type Unsubscribe,
  where,
} from "firebase/firestore";

import { db } from "@/core/firebase";
import { backendRequest, jsonBody } from "@/services/backend.js";
import { trackSyncOperation } from "@/services/syncStatus.js";
import type { Item, StockMovement } from "@/shared/types";

import { toStockMovement } from "./itemMappers.js";
import { getItemServiceError, requireUser } from "./itemServiceUtils.js";

const movementsCollection = collection(db, "stockMovements");

export function subscribeItemStockMovements(
  itemId: string,
  onMovements: (movements: StockMovement[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(movementsCollection, where("itemId", "==", itemId), orderBy("criadoEm", "desc"), limit(50)),
    (snapshot) => onMovements(snapshot.docs.map((movement) => toStockMovement(movement.id, movement.data()))),
    onError
  );
}

export async function listStockMovements(): Promise<StockMovement[]> {
  const movements: StockMovement[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  for (;;) {
    const constraints: QueryConstraint[] = [orderBy("criadoEm", "desc")];
    if (cursor) constraints.push(startAfter(cursor));
    constraints.push(limit(200));
    const snapshot = await getDocs(query(movementsCollection, ...constraints));
    movements.push(...snapshot.docs.map((movement) => toStockMovement(movement.id, movement.data())));
    if (snapshot.size < 200) return movements;
    cursor = snapshot.docs[snapshot.docs.length - 1] ?? null;
    if (!cursor) return movements;
  }
}

export async function listStockMovementsInRange(
  startDate: Date,
  endDateExclusive: Date
): Promise<StockMovement[]> {
  if (
    !Number.isFinite(startDate.getTime()) ||
    !Number.isFinite(endDateExclusive.getTime()) ||
    startDate >= endDateExclusive
  ) {
    throw new Error("Informe um período válido para consultar as movimentações.");
  }

  const movements: StockMovement[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  for (;;) {
    const constraints: QueryConstraint[] = [
      where("criadoEm", ">=", Timestamp.fromDate(startDate)),
      where("criadoEm", "<", Timestamp.fromDate(endDateExclusive)),
      orderBy("criadoEm", "desc"),
    ];
    if (cursor) constraints.push(startAfter(cursor));
    constraints.push(limit(200));
    const snapshot = await getDocs(query(movementsCollection, ...constraints));
    movements.push(...snapshot.docs.map((movement) => toStockMovement(movement.id, movement.data())));
    if (snapshot.size < 200) return movements;
    cursor = snapshot.docs[snapshot.docs.length - 1] ?? null;
    if (!cursor) return movements;
  }
}

export function subscribeStockMovementsPage(
  pageSize: number,
  cursor: QueryDocumentSnapshot<DocumentData> | null,
  onMovements: (
    movements: StockMovement[],
    lastVisible: QueryDocumentSnapshot<DocumentData> | null,
    hasMore: boolean
  ) => void,
  onError: (error: Error) => void,
  type?: StockMovement["type"]
): Unsubscribe {
  const constraints: QueryConstraint[] = [];
  if (type) constraints.push(where("type", "==", type));
  constraints.push(orderBy("criadoEm", "desc"));
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(pageSize + 1));
  return onSnapshot(
    query(movementsCollection, ...constraints),
    (snapshot) => {
      const visibleDocs = snapshot.docs.slice(0, pageSize);
      onMovements(
        visibleDocs.map((movement) => toStockMovement(movement.id, movement.data())),
        visibleDocs.length ? visibleDocs[visibleDocs.length - 1] : null,
        snapshot.docs.length > pageSize
      );
    },
    onError
  );
}

export function subscribeRecentStockMovements(
  onMovements: (movements: StockMovement[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(movementsCollection, orderBy("criadoEm", "desc"), limit(4)),
    (snapshot) => onMovements(snapshot.docs.map((movement) => toStockMovement(movement.id, movement.data()))),
    onError
  );
}

export async function registerStockMovement(
  item: Item,
  quantity: number,
  type: StockMovement["type"],
  reason: string
): Promise<StockMovement> {
  try {
    requireUser();
    const minimumQuantity = type === "AJUSTE" ? 0 : 1;
    if (!Number.isInteger(quantity) || quantity < minimumQuantity || quantity > 1_000_000_000) {
      throw new Error(
        type === "AJUSTE"
          ? "Informe uma quantidade entre zero e 1.000.000.000."
          : "Informe uma quantidade entre 1 e 1.000.000.000."
      );
    }
    const safeReason = reason.trim();
    if (!safeReason || safeReason.length > 500) {
      throw new Error("O motivo deve ter entre 1 e 500 caracteres.");
    }

    return await trackSyncOperation(() =>
      backendRequest<StockMovement>(`/api/items/${encodeURIComponent(item.id)}/movements`, {
        method: "POST",
        body: jsonBody({ quantity, type, reason: safeReason }),
      })
    );
  } catch (error) {
    throw new Error(getItemServiceError(error));
  }
}
