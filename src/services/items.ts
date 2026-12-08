import {
  collection,
  count,
  doc,
  endAt,
  getDoc,
  getAggregateFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  sum,
  startAfter,
  startAt,
  Timestamp,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type Unsubscribe
} from "firebase/firestore";
import { auth, db } from "../firebase/config.js";
import type { AuditChange, Item, StockMovement } from "./api.js";
import { createAuditLogWrite } from "./audit.js";
import { getActorName } from "./claims.js";
import { uploadItemImage } from "./storage.js";
import { trackSyncOperation } from "./syncStatus.js";

const itemsCollection = collection(db, "items");
const movementsCollection = collection(db, "stockMovements");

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

export function getItemServiceError(error: unknown): string {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    "permission-denied": "Você não tem permissão para realizar esta operação.",
    "storage/unauthorized": "Você não tem permissão para enviar esta imagem.",
    "unavailable": "O serviço está temporariamente indisponível. Tente novamente.",
    "network-request-failed": "Falha de conexão. Verifique sua internet e tente novamente."
  };
  if (code && messages[code]) return messages[code];
  if (error instanceof Error) return error.message;
  return "Não foi possível concluir a operação com a publicação.";
}

function requireUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sua sessão expirou. Entre novamente para continuar.");
  }
  return user;
}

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

function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function toItem(id: string, data: DocumentData): Item {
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
    createdAt: asDate(data.criadoEm).toISOString()
  };
}

function itemDocument(input: ItemInput, userId: string, actorName: string) {
  const requiredTextFields = [
    [input.name, 160],
    [input.code, 80],
    [input.categoryName || "Geral", 100],
    [input.locationName || "Estante", 100],
    [input.unit, 40]
  ] as const;
  const optionalTextFields = [
    [input.description || "", 4000],
    [input.supplier || "", 160]
  ] as const;
  if (
    requiredTextFields.some(([value, max]) => value.trim().length === 0 || value.length > max)
    || optionalTextFields.some(([value, max]) => value.length > max)
  ) {
    throw new Error("Revise os campos de texto: há valores vazios ou longos demais.");
  }
  if (!input.categoryId || input.categoryId.length > 100 || !input.locationId || input.locationId.length > 100) {
    throw new Error("Selecione uma categoria e uma estante válidas antes de salvar.");
  }
  if (
    !Number.isSafeInteger(input.quantity) || input.quantity < 0 || input.quantity > 1_000_000_000
    || !Number.isSafeInteger(input.minQuantity) || input.minQuantity < 0 || input.minQuantity > 1_000_000_000
    || (input.price != null && (!Number.isFinite(input.price) || input.price < 0))
  ) {
    throw new Error("Quantidade ou preço inválido.");
  }
  const finalImageUrl = input.imageUrl;
  if (finalImageUrl && !finalImageUrl.startsWith("https://firebasestorage.googleapis.com/")) {
    throw new Error("A imagem precisa estar armazenada no Firebase Storage.");
  }
  const quantity = Math.max(0, Math.trunc(input.quantity));
  const minQuantity = Math.max(0, Math.trunc(input.minQuantity));
  return {
    nome: input.name.trim(),
    nomeNormalizado: normalizeName(input.name),
    descricao: input.description?.trim() || "",
    categoria: input.categoryName?.trim() || "Geral",
    categoriaId: input.categoryId,
    localizacao: input.locationName?.trim() || "Estante",
    localizacaoId: input.locationId,
    preco: input.price ?? null,
    quantidade: quantity,
    quantidadeMinima: minQuantity,
    unidade: input.unit.trim() || "exemplares",
    fornecedor: input.supplier?.trim() || "",
    code: input.code.trim(),
    status: calculateStatus(quantity, minQuantity),
    imagemUrl: finalImageUrl ?? null,
    criadoPor: userId,
    criadoPorNome: actorName,
    atualizadoPor: userId,
    atualizadoPorNome: actorName,
    atualizadoEm: serverTimestamp()
  };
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
  const [all, available, lowStock, unavailable] = await Promise.all([
    getAggregateFromServer(query(itemsCollection), { total: count(), totalQuantity: sum("quantidade") }),
    getAggregateFromServer(query(itemsCollection, where("status", "==", "DISPONIVEL")), { total: count() }),
    getAggregateFromServer(query(itemsCollection, where("status", "==", "ESTOQUE_BAIXO")), { total: count() }),
    getAggregateFromServer(query(itemsCollection, where("status", "==", "INDISPONIVEL")), { total: count() })
  ]);
  return {
    totalItems: all.data().total ?? 0,
    totalQuantity: all.data().totalQuantity ?? 0,
    available: available.data().total ?? 0,
    lowStock: lowStock.data().total ?? 0,
    unavailable: unavailable.data().total ?? 0
  };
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
        hasMore: snapshot.docs.length > pageSize
      });
    },
    (error) => onError(error)
  );
}

export async function createItem(input: ItemInput, image?: File): Promise<Item> {
  try {
    const user = requireUser();
    const actorName = await getActorName(user);
    const itemRef = doc(itemsCollection);
    const document = itemDocument(input, user.uid, actorName);
    const imageUrl = image ? await uploadItemImage(image, itemRef.id) : input.imageUrl;
    const finalDocument = imageUrl === document.imagemUrl ? document : { ...document, imagemUrl: imageUrl ?? null };
    const criadoEm = serverTimestamp();
    const audit = await createAuditLogWrite(
      "CREATE",
      "Item",
      `Criou "${input.name.trim()}" (${input.code.trim()})`,
      itemRef.id
    );
    const batch = writeBatch(db);
    batch.set(itemRef, { ...finalDocument, criadoEm });
    batch.set(audit.ref, audit.data);
    await trackSyncOperation(() => batch.commit());
    return toItem(itemRef.id, { ...finalDocument, criadoEm: new Date() });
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
    const user = requireUser();
    const actorName = await getActorName(user);
    const document = itemDocument(input, user.uid, actorName);
    const imageUrl = image ? await uploadItemImage(image, id) : input.imageUrl;
    const { criadoPor, criadoPorNome, ...updatedDocument } = imageUrl === document.imagemUrl
      ? document
      : { ...document, imagemUrl: imageUrl ?? null };
    void criadoPor;
    void criadoPorNome;
    const itemRef = doc(db, "items", id);
    const audit = changes.length > 0
      ? await createAuditLogWrite(
        "UPDATE",
        "Item",
        `Editou "${input.name.trim()}" (${input.code.trim()})`,
        id,
        changes
      )
      : null;
    await trackSyncOperation(() => runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(itemRef);
      if (!snapshot.exists()) throw new Error("Publicação não encontrada para edição.");
      if (expectedRevision && timestampRevision(snapshot.data().atualizadoEm) !== expectedRevision) {
        throw new Error("Esta publicação foi alterada por outra pessoa. Reabra o formulário antes de salvar.");
      }
      transaction.update(itemRef, updatedDocument);
      if (audit) transaction.set(audit.ref, audit.data);
    }));
  } catch (error) {
    throw new Error(getItemServiceError(error));
  }
}

export async function deleteItem(id: string, details = `Excluiu "${id}"`): Promise<void> {
  try {
    requireUser();
    const audit = await createAuditLogWrite("DELETE", "Item", details, id);
    const batch = writeBatch(db);
    batch.delete(doc(db, "items", id));
    batch.set(audit.ref, audit.data);
    await trackSyncOperation(() => batch.commit());
  } catch (error) {
    throw new Error(getItemServiceError(error));
  }
}

function toStockMovement(id: string, data: DocumentData): StockMovement {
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
    createdAt: asDate(data.criadoEm).toISOString()
  };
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
  if (!Number.isFinite(startDate.getTime()) || !Number.isFinite(endDateExclusive.getTime())
    || startDate >= endDateExclusive) {
    throw new Error("Informe um período válido para consultar as movimentações.");
  }

  const movements: StockMovement[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  for (;;) {
    const constraints: QueryConstraint[] = [
      where("criadoEm", ">=", Timestamp.fromDate(startDate)),
      where("criadoEm", "<", Timestamp.fromDate(endDateExclusive)),
      orderBy("criadoEm", "desc")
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
  onMovements: (movements: StockMovement[], lastVisible: QueryDocumentSnapshot<DocumentData> | null, hasMore: boolean) => void,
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
    const user = requireUser();
    const minimumQuantity = type === "AJUSTE" ? 0 : 1;
    if (!Number.isInteger(quantity) || quantity < minimumQuantity || quantity > 1_000_000_000) {
      throw new Error(type === "AJUSTE"
        ? "Informe um saldo entre zero e 1.000.000.000."
        : "Informe uma quantidade entre 1 e 1.000.000.000.");
    }
    const safeReason = reason.trim();
    if (!safeReason || safeReason.length > 500) {
      throw new Error("O motivo deve ter entre 1 e 500 caracteres.");
    }

    const itemRef = doc(db, "items", item.id);
    const movementRef = doc(movementsCollection);
    const userName = await getActorName(user);
    const audit = await createAuditLogWrite(
      "STOCK_MOVEMENT",
      "StockMovement",
      `${type} de ${quantity} em "${item.name}"`,
      movementRef.id
    );

    const movement = await trackSyncOperation(() => runTransaction(db, async (transaction) => {
      const snapshot = await transaction.get(itemRef);
      if (!snapshot.exists()) throw new Error("Publicação não encontrada.");

      const itemData = snapshot.data();
      const previousQuantity = Number(itemData.quantidade ?? 0);
      const nextQuantity = type === "ENTRADA"
        ? previousQuantity + quantity
        : type === "SAIDA"
          ? previousQuantity - quantity
          : quantity;
      if (nextQuantity < 0) throw new Error("A saída não pode ser maior que o saldo disponível.");
      if (nextQuantity > 1_000_000_000) throw new Error("O saldo excede o limite permitido.");

      const minQuantity = Number(itemData.quantidadeMinima ?? 0);
      const itemName = String(itemData.nome ?? item.name);
      const unit = String(itemData.unidade ?? item.unit);
      transaction.update(itemRef, {
        quantidade: nextQuantity,
        status: calculateStatus(nextQuantity, minQuantity),
        atualizadoPor: user.uid,
        atualizadoPorNome: userName,
        atualizadoEm: serverTimestamp()
      });
      transaction.set(movementRef, {
        itemId: item.id,
        itemName,
        quantity,
        prevQuantity: previousQuantity,
        nextQuantity,
        type,
        reason: safeReason,
        criadoPor: user.uid,
        userName,
        criadoEm: serverTimestamp()
      });
      transaction.set(audit.ref, audit.data);

      return {
        id: movementRef.id,
        itemId: item.id,
        itemName,
        quantity,
        prevQuantity: previousQuantity,
        nextQuantity,
        type,
        reason: safeReason,
        userId: user.uid,
        userName,
        createdAt: new Date().toISOString(),
        unit,
        minQuantity
      } satisfies StockMovement;
    }));

    return movement;
  } catch (error) {
    throw new Error(getItemServiceError(error));
  }
}
