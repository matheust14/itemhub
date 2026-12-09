import {
  collection,
  doc,
  type DocumentData,
  endAt,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  startAfter,
  startAt,
  type Unsubscribe,
  where,
} from "firebase/firestore";

import { db } from "@/core/firebase";
import { backendRequest, jsonBody } from "@/services/backend.js";
import { uploadItemImage } from "@/services/storage.js";
import { trackSyncOperation } from "@/services/syncStatus.js";
import type { AuditChange, Item } from "@/shared/types";

import { toItem } from "./itemMappers.js";
import { getItemServiceError, requireUser } from "./itemServiceUtils.js";
export { getItemServiceError } from "./itemServiceUtils.js";
export {
  listStockMovements,
  listStockMovementsInRange,
  registerStockMovement,
  subscribeItemStockMovements,
  subscribeRecentStockMovements,
  subscribeStockMovementsPage,
} from "./stockMovements.js";

const itemsCollection = collection(db, "items");

export interface ItemInput {
  name: string;
  code: string;
  description?: string;
  categoryId: string;
  categoryName?: string;
  locationId: string;
  locationName?: string;
  quantity: number;
  minQuantity: number;
  unit: string;
  supplier?: string;
  price?: number | null;
  imageUrl?: string;
}

export interface ItemFilters {
  categoryId?: string;
  locationId?: string;
  status?: Item["status"];
  namePrefix?: string;
}

export interface DashboardItemStats {
  totalItems: number;
  available: number;
  lowStock: number;
  unavailable: number;
  totalQuantity: number;
}

export interface ItemPage {
  items: Item[];
  lastVisible: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

function normalizeName(name: string): string {
  return name
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function validateItemInput(input: ItemInput) {
  const requiredTextFields = [
    [input.name, 160],
    [input.code, 80],
    [input.categoryName || "Geral", 100],
    [input.locationName || "Estante", 100],
    [input.unit, 40],
  ] as const;
  const optionalTextFields = [
    [input.description || "", 4000],
    [input.supplier || "", 160],
  ] as const;
  if (
    requiredTextFields.some(([value, max]) => value.trim().length === 0 || value.length > max) ||
    optionalTextFields.some(([value, max]) => value.length > max)
  ) {
    throw new Error("Revise os campos de texto: há valores vazios ou longos demais.");
  }
  if (
    !input.categoryId ||
    input.categoryId.length > 100 ||
    !input.locationId ||
    input.locationId.length > 100
  ) {
    throw new Error("Selecione uma categoria e uma estante válidas antes de salvar.");
  }
  if (
    !Number.isSafeInteger(input.quantity) ||
    input.quantity < 0 ||
    input.quantity > 1_000_000_000 ||
    !Number.isSafeInteger(input.minQuantity) ||
    input.minQuantity < 0 ||
    input.minQuantity > 1_000_000_000 ||
    (input.price != null && (!Number.isFinite(input.price) || input.price < 0))
  ) {
    throw new Error("Quantidade ou preço inválido.");
  }
  const finalImageUrl = input.imageUrl;
  if (finalImageUrl && !finalImageUrl.startsWith("https://firebasestorage.googleapis.com/")) {
    throw new Error("A imagem precisa estar armazenada no Firebase Storage.");
  }
}

export async function listItems(filters: ItemFilters = {}): Promise<Item[]> {
  const items: Item[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  for (;;) {
    const constraints: QueryConstraint[] = [];
    if (filters.categoryId) constraints.push(where("categoriaId", "==", filters.categoryId));
    if (filters.locationId) constraints.push(where("localizacaoId", "==", filters.locationId));
    if (filters.status) constraints.push(where("status", "==", filters.status));
    const prefix = filters.namePrefix ? normalizeName(filters.namePrefix) : "";
    if (prefix) {
      constraints.push(orderBy("nomeNormalizado"), startAt(prefix), endAt(`${prefix}\uf8ff`));
    } else {
      constraints.push(orderBy("criadoEm", "desc"));
    }
    if (cursor) constraints.push(startAfter(cursor));
    constraints.push(limit(200));
    const snapshot = await getDocs(query(itemsCollection, ...constraints));
    items.push(...snapshot.docs.map((item) => toItem(item.id, item.data())));
    if (snapshot.size < 200) return items;
    cursor = snapshot.docs[snapshot.docs.length - 1] ?? null;
    if (!cursor) return items;
  }
}

export async function getDashboardItemStats(): Promise<DashboardItemStats> {
  const items = await listItems();
  return items.reduce<DashboardItemStats>(
    (stats, item) => {
      stats.totalItems += 1;
      stats.totalQuantity += item.quantity;
      if (item.status === "DISPONIVEL") stats.available += 1;
      if (item.status === "ESTOQUE_BAIXO") stats.lowStock += 1;
      if (item.status === "INDISPONIVEL") stats.unavailable += 1;
      return stats;
    },
    { totalItems: 0, available: 0, lowStock: 0, unavailable: 0, totalQuantity: 0 }
  );
}

export function subscribeRecentItems(
  onItems: (items: Item[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(itemsCollection, orderBy("atualizadoEm", "desc"), limit(8)),
    (snapshot) => onItems(snapshot.docs.map((item) => toItem(item.id, item.data()))),
    onError
  );
}

export function subscribeItem(
  itemId: string,
  onItem: (item: Item | null) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    doc(itemsCollection, itemId),
    (snapshot) => onItem(snapshot.exists() ? toItem(snapshot.id, snapshot.data()) : null),
    onError
  );
}

export async function getItem(id: string): Promise<Item | null> {
  const snapshot = await getDoc(doc(db, "items", id));
  return snapshot.exists() ? toItem(snapshot.id, snapshot.data()) : null;
}

export function subscribeItemsPage(
  filters: ItemFilters,
  pageSize: number,
  cursor: QueryDocumentSnapshot<DocumentData> | null,
  onPage: (page: ItemPage) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const constraints = [];
  if (filters.categoryId) {
    constraints.push(where("categoriaId", "==", filters.categoryId));
  }
  if (filters.locationId) {
    constraints.push(where("localizacaoId", "==", filters.locationId));
  }
  if (filters.status) {
    constraints.push(where("status", "==", filters.status));
  }

  const prefix = filters.namePrefix ? normalizeName(filters.namePrefix) : "";
  if (prefix) {
    constraints.push(orderBy("nomeNormalizado"), startAt(prefix), endAt(`${prefix}\uf8ff`));
  } else {
    constraints.push(orderBy("criadoEm", "desc"));
  }
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(pageSize + 1));

  return onSnapshot(
    query(itemsCollection, ...constraints),
    (snapshot) => {
      const visibleDocs = snapshot.docs.slice(0, pageSize);
      const lastVisible = visibleDocs.length ? visibleDocs[visibleDocs.length - 1] : null;
      onPage({
        items: visibleDocs.map((item) => toItem(item.id, item.data())),
        lastVisible,
        hasMore: snapshot.docs.length > pageSize,
      });
    },
    (error) => onError(error)
  );
}

export async function createItem(input: ItemInput, image?: File): Promise<Item> {
  try {
    requireUser();
    const itemRef = doc(itemsCollection);
    validateItemInput(input);
    const imageUrl = image ? await uploadItemImage(image, itemRef.id) : input.imageUrl;
    return await trackSyncOperation(() =>
      backendRequest<Item>("/api/items", {
        method: "POST",
        body: jsonBody({ ...input, id: itemRef.id, imageUrl: imageUrl ?? null }),
      })
    );
  } catch (error) {
    throw new Error(getItemServiceError(error));
  }
}

export async function updateItem(
  id: string,
  input: ItemInput,
  image?: File,
  changes: AuditChange[] = [],
  expectedRevision?: string
): Promise<void> {
  try {
    requireUser();
    validateItemInput(input);
    const imageUrl = image ? await uploadItemImage(image, id) : input.imageUrl;
    void changes;
    await trackSyncOperation(() =>
      backendRequest<Item>(`/api/items/${encodeURIComponent(id)}`, {
        method: "PUT",
        body: jsonBody({ ...input, imageUrl: imageUrl ?? null, expectedRevision }),
      })
    );
  } catch (error) {
    throw new Error(getItemServiceError(error));
  }
}

export async function deleteItem(id: string, details = `Excluiu "${id}"`): Promise<void> {
  try {
    requireUser();
    void details;
    await trackSyncOperation(() =>
      backendRequest(`/api/items/${encodeURIComponent(id)}`, {
        method: "DELETE",
      })
    );
  } catch (error) {
    throw new Error(getItemServiceError(error));
  }
}
