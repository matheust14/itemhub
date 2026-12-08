import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  serverTimestamp,
  Timestamp,
  setDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type Unsubscribe
} from "firebase/firestore";
import { calculatorWrapper } from "../lib/calculatorWrapper.js";
import { auth, db } from "../firebase/config.js";
import { getUserClaims } from "./claims.js";
import { createAuditLogWrite, parseAuditLog } from "./audit.js";
import { trackSyncOperation } from "./syncStatus.js";
import {
  createItem as createFirestoreItem,
  deleteItem as deleteFirestoreItem,
  getItem as getFirestoreItem,
  listItems,
  listStockMovements,
  registerStockMovement as registerFirestoreStockMovement,
  updateItem as updateFirestoreItem,
  type ItemInput
} from "./items.js";

// Store central: todos os dados vivem no Firebase (Auth, Firestore e Storage).
// Não há backend próprio: a aplicação é um site estático que fala direto com o Firebase.

export interface Item {
  id: string;
  name: string;
  code: string;
  description?: string;
  categoryId: string;
  locationId: string;
  quantity: number;
  minQuantity: number;
  unit: string;
  status: 'DISPONIVEL' | 'ESTOQUE_BAIXO' | 'INDISPONIVEL' | 'INATIVO';
  price?: number | null;
  supplier?: string;
  imageUrl?: string;
  createdBy?: string;
  createdByName?: string;
  updatedBy?: string;
  updatedByName?: string;
  updatedAt?: string;
  revision?: string;
  createdAt: string;
  category?: Category;
  location?: Location;
}

export interface Category {
  id: string;
  name: string;
  createdBy?: string;
  createdByName?: string;
  updatedBy?: string;
  updatedByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Location {
  id: string;
  name: string;
  createdBy?: string;
  createdByName?: string;
  updatedBy?: string;
  updatedByName?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StockMovement {
  id: string;
  itemId: string;
  itemName?: string;
  item?: Item;
  quantity: number;
  prevQuantity?: number;
  nextQuantity?: number;
  type: 'ENTRADA' | 'SAIDA' | 'AJUSTE';
  reason: string;
  userId?: string;
  userName?: string;
  user?: { id: string; name: string; email: string };
  unit?: string;
  minQuantity?: number;
  createdAt: string;
}

export interface CalcHistory {
  id: string;
  operation: string;
  inputs: string;
  result: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  type?: 'INFO' | 'WARNING' | 'CRITICAL';
  audience?: "ALL" | "ADMIN";
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userName: string;
  user?: { id: string; name: string; email: string };
  action: string;
  entity: string;
  entityId: string;
  userRole: string;
  details: string;
  changes?: Array<{ field: string; before: string; after: string }>;
  createdAt: string;
}

export type AuditAction =
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "STOCK_MOVEMENT"
  | "ROLE_CHANGE"
  | "BLOCK"
  | "UNBLOCK"
  | "USER_REMOVAL"
  | "LOGIN"
  | "LOGIN_REQUEST"
  | "ACCESS_APPROVED"
  | "ACCESS_REJECTED"
  | "EXPORT"
  | "RESET";

export interface AuditChange {
  field: string;
  before: string;
  after: string;
}

type TaxonomyKind = "categories" | "locations";

const BATCH_LIMIT = 400;
function requireUser() {
  const user = auth.currentUser;
  if (!user) throw new Error("Sua sessão expirou. Entre novamente para continuar.");
  return user;
}

function toIso(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "string" || typeof value === "number") return new Date(value).toISOString();
  // serverTimestamp pendente (escrita local ainda não confirmada)
  return new Date().toISOString();
}

function normalizeName(name: string): string {
  return name.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function friendlyError(error: unknown, fallback: string): Error {
  const code = (error as { code?: string })?.code;
  if (code === "permission-denied") return new Error("Você não tem permissão para realizar esta operação.");
  if (code === "unavailable") return new Error("Serviço temporariamente indisponível. Tente novamente.");
  return error instanceof Error ? error : new Error(fallback);
}

async function deleteCollectionDocs(name: string): Promise<void> {
  // Apaga em lotes para respeitar o limite de 500 operações por batch.
  for (;;) {
    const snapshot = await getDocs(query(collection(db, name), limit(BATCH_LIMIT)));
    if (snapshot.empty) return;
    const batch = writeBatch(db);
    snapshot.docs.forEach((entry) => batch.delete(entry.ref));
    await trackSyncOperation(() => batch.commit());
    if (snapshot.size < BATCH_LIMIT) return;
  }
}

function toNotification(id: string, data: DocumentData): Notification {
  return {
    id,
    title: String(data.title ?? ""),
    message: String(data.message ?? ""),
    isRead: data.isRead === true,
    type: data.type === "CRITICAL" || data.type === "WARNING" ? data.type : "INFO",
    audience: data.audience === "ADMIN" ? "ADMIN" : "ALL",
    createdAt: toIso(data.criadoEm)
  };
}

class ItemHubStore {
  private items: Item[] = [];
  private categories: Category[] = [];
  private locations: Location[] = [];
  private movements: StockMovement[] = [];
  private calcHistory: CalcHistory[] = [];
  private notifications: Notification[] = [];
  private auditLogs: AuditLog[] = [];

  public async refreshItems() {
    try {
      this.items = await listItems();
    } catch (err) {
      console.warn("Aviso: falha ao carregar itens:", err);
    }
  }

  private async loadTaxonomy(kind: TaxonomyKind): Promise<Category[]> {
    const snapshot = await getDocs(query(collection(db, kind), orderBy("nome")));
    return snapshot.docs.map((entry) => this.toTaxonomy(entry.id, entry.data()));
  }

  private toTaxonomy(id: string, data: DocumentData): Category {
    return {
      id,
      name: String(data.nome ?? ""),
      createdBy: typeof data.criadoPor === "string" ? data.criadoPor : undefined,
      createdByName: typeof data.criadoPorNome === "string" ? data.criadoPorNome : undefined,
      updatedBy: typeof data.atualizadoPor === "string" ? data.atualizadoPor : undefined,
      updatedByName: typeof data.atualizadoPorNome === "string" ? data.atualizadoPorNome : undefined,
      createdAt: data.criadoEm ? toIso(data.criadoEm) : undefined,
      updatedAt: data.atualizadoEm ? toIso(data.atualizadoEm) : undefined
    };
  }

  public subscribeTaxonomy(
    kind: TaxonomyKind,
    onChange: (records: Category[]) => void,
    onError: (error: Error) => void
  ): Unsubscribe {
    return onSnapshot(
      query(collection(db, kind), orderBy("nome")),
      (snapshot) => {
        const records = snapshot.docs.map((entry) => this.toTaxonomy(entry.id, entry.data()));
        if (kind === "categories") this.categories = records;
        else this.locations = records;
        onChange(records);
      },
      onError
    );
  }

  public async refreshCategories() {
    try {
      this.categories = await this.loadTaxonomy("categories");
    } catch (err) {
      console.warn("Aviso: falha ao carregar categorias:", err);
    }
  }

  public async refreshLocations() {
    try {
      this.locations = await this.loadTaxonomy("locations");
    } catch (err) {
      console.warn("Aviso: falha ao carregar localizações:", err);
    }
  }

  public async refreshMovements() {
    try {
      this.movements = await listStockMovements();
    } catch (err) {
      console.warn("Aviso: falha ao carregar movimentações:", err);
    }
  }

  public async refreshNotifications() {
    try {
      const snapshot = await getDocs(query(
        collection(db, "notifications"),
        where("audience", "==", "ALL"),
        orderBy("criadoEm", "desc"),
        limit(100)
      ));
      this.notifications = snapshot.docs.map((entry) => toNotification(entry.id, entry.data()));
    } catch (err) {
      console.warn("Aviso: falha ao carregar notificações:", err);
    }
  }

  /** Atualização em tempo real das notificações (substitui o polling a cada 5 s do backend). */
  public subscribeNotifications(
    onChange: (list: Notification[]) => void,
    isAdmin = false,
    onError?: (error: Error) => void
  ): Unsubscribe {
    const audienceQuery = isAdmin
      ? where("audience", "in", ["ALL", "ADMIN"])
      : where("audience", "==", "ALL");
    return onSnapshot(
      query(collection(db, "notifications"), audienceQuery, orderBy("criadoEm", "desc"), limit(100)),
      (snapshot) => {
        this.notifications = snapshot.docs.map((entry) => toNotification(entry.id, entry.data()));
        onChange([...this.notifications]);
      },
      (error) => {
        console.warn("Aviso: falha ao acompanhar notificações:", error);
        onError?.(error);
      }
    );
  }

  public subscribeTaxonomyCount(
    kind: TaxonomyKind,
    onCount: (count: number) => void,
    onError: (error: Error) => void
  ): Unsubscribe {
    return onSnapshot(
      collection(db, kind),
      (snapshot) => onCount(snapshot.size),
      onError
    );
  }

  public subscribeCalcHistory(
    onChange: (rows: CalcHistory[]) => void,
    onError: (error: Error) => void
  ): Unsubscribe {
    const user = auth.currentUser;
    if (!user) {
      onChange([]);
      return () => {};
    }
    return onSnapshot(
      query(collection(db, "users", user.uid, "calculatorHistory"), orderBy("criadoEm", "desc"), limit(50)),
      (snapshot) => {
        this.calcHistory = snapshot.docs.map((entry) => {
          const data = entry.data();
          return {
            id: entry.id,
            operation: String(data.operation ?? ""),
            inputs: String(data.inputs ?? ""),
            result: String(data.result ?? ""),
            createdAt: toIso(data.criadoEm)
          };
        });
        onChange([...this.calcHistory]);
      },
      onError
    );
  }

  public async refreshAuditLogs() {
    const user = auth.currentUser;
    if (!user) return;
    try {
      // Só administradores podem ler os logs (regra do Firestore); evita requisições negadas.
      if (!(await getUserClaims(user)).admin) {
        this.auditLogs = [];
        return;
      }
      const logs: AuditLog[] = [];
      let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
      for (;;) {
        const constraints: QueryConstraint[] = [orderBy("criadoEm", "desc")];
        if (cursor) constraints.push(startAfter(cursor));
        constraints.push(limit(BATCH_LIMIT));
        const snapshot = await getDocs(query(collection(db, "auditLogs"), ...constraints));
        logs.push(...snapshot.docs.map((entry) => parseAuditLog(entry.id, entry.data())));
        if (snapshot.size < BATCH_LIMIT) break;
        cursor = snapshot.docs[snapshot.docs.length - 1] ?? null;
        if (!cursor) break;
      }
      this.auditLogs = logs;
    } catch (error) {
      console.error("Falha ao carregar logs de auditoria:", error);
      throw friendlyError(error, "Não foi possível carregar a auditoria para o backup.");
    }
  }

  public checkStockAlerts() {
    return this.refreshNotifications();
  }

  // Getters para renderização reativa
  public getItems() { return this.items; }
  public getCategories() { return this.categories; }
  public getLocations() { return this.locations; }
  public getMovements() { return this.movements; }
  public getCalcHistory() { return this.calcHistory; }
  public getNotifications() { return this.notifications; }
  public getAuditLogs() { return this.auditLogs; }

  // Trilha de auditoria: nunca derruba a operação principal se falhar.
  private async audit(
    action: AuditAction,
    entity: string,
    details: string,
    entityId = "",
    changes: AuditChange[] = []
  ) {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const audit = await createAuditLogWrite(action, entity, details, entityId, changes);
      await trackSyncOperation(() => setDoc(audit.ref, audit.data));
    } catch (err) {
      console.warn("Aviso: não foi possível registrar a auditoria:", err);
    }
  }

  public async recordAuditEvent(
    action: AuditAction,
    entity: string,
    details: string,
    entityId = "",
    changes: AuditChange[] = []
  ) {
    await this.audit(action, entity, details, entityId, changes);
  }

  private async notify(title: string, message: string, type: "INFO" | "WARNING" | "CRITICAL") {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await trackSyncOperation(() => addDoc(collection(db, "notifications"), {
        title: title.slice(0, 120),
        message: message.slice(0, 400),
        type,
        isRead: false,
        audience: "ALL",
        criadoPor: user.uid,
        criadoEm: serverTimestamp()
      }));
    } catch (err) {
      console.warn("Aviso: não foi possível criar a notificação:", err);
    }
  }

  // Itens (Firestore + Storage)
  public async createItem(itemData: ItemInput, image?: File) {
    return createFirestoreItem(this.withTaxonomyNames(itemData), image);
  }

  public async updateItem(
    id: string,
    updatedData: Partial<Item>,
    image?: File,
    expectedRevision?: string
  ) {
    const currentItem = await getFirestoreItem(id);
    if (!currentItem) {
      throw new Error("Publicação não encontrada para edição.");
    }
    if (expectedRevision && currentItem.revision !== expectedRevision) {
      throw new Error("Esta publicação foi alterada por outra pessoa. Reabra o formulário antes de salvar.");
    }
    const merged = { ...currentItem, ...updatedData };
    const input = this.withTaxonomyNames({
      name: merged.name,
      code: merged.code,
      description: merged.description,
      categoryId: merged.categoryId,
      categoryName: merged.category?.name,
      locationId: merged.locationId,
      locationName: merged.location?.name,
      quantity: merged.quantity,
      minQuantity: merged.minQuantity,
      unit: merged.unit,
      supplier: merged.supplier,
      price: merged.price,
      imageUrl: merged.imageUrl
    });
    const changeableFields: Array<keyof Item> = [
      "name", "code", "categoryId", "locationId", "quantity",
      "minQuantity", "unit", "supplier", "price"
    ];
    const changes = changeableFields
      .filter((field) => currentItem[field] !== merged[field])
      .map((field) => ({
        field,
        before: String(currentItem[field] ?? ""),
        after: String(merged[field] ?? "")
      }));
    if (currentItem.description !== merged.description) {
      changes.push({
        field: "description",
        before: currentItem.description ? "Preenchida" : "Vazia",
        after: merged.description ? "Preenchida" : "Vazia"
      });
    }
    if (currentItem.imageUrl !== merged.imageUrl) {
      changes.push({
        field: "imageUrl",
        before: currentItem.imageUrl ? "Imagem definida" : "Sem imagem",
        after: merged.imageUrl ? "Imagem definida" : "Sem imagem"
      });
    }
    await updateFirestoreItem(id, input, image, changes, expectedRevision);
  }

  public async deleteItem(id: string) {
    const existing = this.items.find((entry) => entry.id === id);
    await deleteFirestoreItem(id, `Excluiu "${existing?.name ?? id}"`);
    return true;
  }

  public async registerStockMovement(itemId: string, qty: number, type: 'ENTRADA' | 'SAIDA' | 'AJUSTE', reason: string) {
    const item = this.items.find((entry) => entry.id === itemId) ?? await getFirestoreItem(itemId);
    if (!item) throw new Error("Publicação não encontrada.");
    const mov = await registerFirestoreStockMovement(item, qty, type, reason);

    const next = mov.nextQuantity ?? 0;
    const itemName = mov.itemName || item.name;
    const minQuantity = mov.minQuantity ?? item.minQuantity;
    const unit = mov.unit || item.unit;
    if (next <= 0) {
      void this.notify("Estoque zerado", `"${itemName}" está sem exemplares.`, "CRITICAL");
    } else if (next <= minQuantity) {
      void this.notify("Estoque baixo", `"${itemName}" chegou a ${next} ${unit} (mínimo ${minQuantity}).`, "WARNING");
    }
    return mov;
  }

  private withTaxonomyNames(itemData: ItemInput): ItemInput {
    return {
      ...itemData,
      categoryName: itemData.categoryName || this.categories.find((category) => category.id === itemData.categoryId)?.name,
      locationName: itemData.locationName || this.locations.find((location) => location.id === itemData.locationId)?.name
    };
  }

  // Categorias e estantes (Firestore)
  private async addTaxonomy(kind: TaxonomyKind, rawName: string): Promise<Category> {
    const user = requireUser();
    const name = rawName.trim();
    if (!name || name.length > 100) throw new Error("O nome deve ter entre 1 e 100 caracteres.");
    const normalized = normalizeName(name);
    if (this.getTaxonomy(kind).some((entry) => normalizeName(entry.name) === normalized)) {
      throw new Error("Já existe um registro com este nome.");
    }
    try {
      const ref = doc(collection(db, kind));
      const taxonomy = {
        nome: name,
        nomeNormalizado: normalized,
        criadoPor: user.uid,
        criadoPorNome: (user.displayName || user.email || "Usuário desconhecido").slice(0, 160),
        atualizadoPor: user.uid,
        atualizadoPorNome: (user.displayName || user.email || "Usuário desconhecido").slice(0, 160),
        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp()
      };
      const entity = kind === "categories" ? "Categoria" : "Estante";
      const audit = await createAuditLogWrite("CREATE", entity, `Criou "${name}"`, ref.id);
      const batch = writeBatch(db);
      batch.set(ref, taxonomy);
      batch.set(audit.ref, audit.data);
      await trackSyncOperation(() => batch.commit());
      return { id: ref.id, name };
    } catch (error) {
      throw friendlyError(error, "Não foi possível salvar o registro.");
    }
  }

  private getTaxonomy(kind: TaxonomyKind): Category[] {
    return kind === "categories" ? this.categories : this.locations;
  }

  private async renameTaxonomy(kind: TaxonomyKind, id: string, rawName: string) {
    const user = requireUser();
    const name = rawName.trim();
    if (!name || name.length > 100) throw new Error("O nome deve ter entre 1 e 100 caracteres.");
    const normalized = normalizeName(name);
    if (this.getTaxonomy(kind).some((entry) => entry.id !== id && normalizeName(entry.name) === normalized)) {
      throw new Error("Já existe um registro com este nome.");
    }
    try {
      const previousName = this.getTaxonomy(kind).find((entry) => entry.id === id)?.name || "";
      const entity = kind === "categories" ? "Categoria" : "Estante";
      const audit = await createAuditLogWrite("UPDATE", entity, `Renomeou para "${name}"`, id, [
        { field: "name", before: previousName, after: name }
      ]);
      const batch = writeBatch(db);
      batch.update(doc(db, kind, id), {
        nome: name,
        nomeNormalizado: normalized,
        atualizadoPor: user.uid,
        atualizadoPorNome: (user.displayName || user.email || "Usuário desconhecido").slice(0, 160),
        atualizadoEm: serverTimestamp()
      });
      batch.set(audit.ref, audit.data);
      await trackSyncOperation(() => batch.commit());
      return { id, name };
    } catch (error) {
      throw friendlyError(error, "Não foi possível atualizar o registro.");
    }
  }

  private async removeTaxonomy(kind: TaxonomyKind, id: string) {
    requireUser();
    const field = kind === "categories" ? "categoriaId" : "localizacaoId";
    try {
      const inUse = await getDocs(query(collection(db, "items"), where(field, "==", id), limit(1)));
      if (!inUse.empty) {
        throw new Error("Não é possível excluir: existem publicações vinculadas a este registro.");
      }
      const label = this.getTaxonomy(kind).find((entry) => entry.id === id)?.name ?? id;
      const entity = kind === "categories" ? "Categoria" : "Estante";
      const audit = await createAuditLogWrite("DELETE", entity, `Excluiu "${label}"`, id);
      const batch = writeBatch(db);
      batch.delete(doc(db, kind, id));
      batch.set(audit.ref, audit.data);
      await trackSyncOperation(() => batch.commit());
    } catch (error) {
      throw friendlyError(error, "Não foi possível excluir o registro.");
    }
  }

  public async addCategory(name: string) {
    return this.addTaxonomy("categories", name);
  }

  public async updateCategory(id: string, name: string) {
    return this.renameTaxonomy("categories", id, name);
  }

  public async deleteCategory(id: string) {
    await this.removeTaxonomy("categories", id);
  }

  public async addLocation(name: string) {
    return this.addTaxonomy("locations", name);
  }

  public async updateLocation(id: string, name: string) {
    return this.renameTaxonomy("locations", id, name);
  }

  public async deleteLocation(id: string) {
    await this.removeTaxonomy("locations", id);
  }

  // Calculadora (histórico por usuário: users/{uid}/calculatorHistory)
  public async addCalcRow(operation: string, inputs: string, result: string) {
    const user = requireUser();
    const ref = await trackSyncOperation(() => addDoc(collection(db, "users", user.uid, "calculatorHistory"), {
      operation: operation.slice(0, 80),
      inputs: inputs.slice(0, 300),
      result: result.slice(0, 120),
      criadoEm: serverTimestamp()
    }));
    return {
      id: ref.id,
      operation: operation.slice(0, 80),
      inputs: inputs.slice(0, 300),
      result: result.slice(0, 120),
      createdAt: new Date().toISOString()
    } satisfies CalcHistory;
  }

  public async clearCalcHistory() {
    const user = requireUser();
    const history = collection(db, "users", user.uid, "calculatorHistory");
    for (;;) {
      const snapshot = await getDocs(query(history, limit(BATCH_LIMIT)));
      if (snapshot.empty) break;
      const batch = writeBatch(db);
      snapshot.docs.forEach((entry) => batch.delete(entry.ref));
      await trackSyncOperation(() => batch.commit());
    }
  }

  public async deleteCalcRow(id: string) {
    const user = requireUser();
    await trackSyncOperation(() => deleteDoc(doc(db, "users", user.uid, "calculatorHistory", id)));
  }

  // Notificações
  public async markAllNotificationsAsRead() {
    requireUser();
    const unread = this.notifications.filter((entry) => !entry.isRead);
    for (let start = 0; start < unread.length; start += BATCH_LIMIT) {
      const batch = writeBatch(db);
      unread.slice(start, start + BATCH_LIMIT).forEach((entry) => {
        batch.update(doc(db, "notifications", entry.id), { isRead: true });
      });
      await trackSyncOperation(() => batch.commit());
    }
  }

  public async clearNotifications() {
    try {
      await deleteCollectionDocs("notifications");
    } catch (error) {
      throw friendlyError(error, "Não foi possível limpar as notificações.");
    }
  }

  public async clearAuditLogs() {
    try {
      const user = requireUser();
      const token = await user.getIdToken();
      const response = await trackSyncOperation(() => fetch("/api/clear-audit-logs", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` }
      }));
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = result && typeof result === "object" && "error" in result
          ? String(result.error)
          : "Não foi possível limpar os logs.";
        throw new Error(message);
      }
    } catch (error) {
      throw friendlyError(error, "Não foi possível limpar os logs.");
    }
    this.auditLogs = [];
  }

  /** Apaga dados operacionais, preservando a auditoria para manter o registro do reset. */
  public async resetAllData() {
    try {
      for (const name of ["items", "stockMovements", "categories", "locations", "notifications"]) {
        await deleteCollectionDocs(name);
      }
    } catch (error) {
      throw friendlyError(error, "Não foi possível redefinir o sistema.");
    }
    await this.audit("RESET", "Sistema", "Redefiniu os dados operacionais do sistema");
    this.items = [];
    this.categories = [];
    this.locations = [];
    this.movements = [];
    this.notifications = [];
  }

  public async exportBackup() {
    const [items, categories, locations, movements] = await Promise.all([
      listItems(),
      this.loadTaxonomy("categories"),
      this.loadTaxonomy("locations"),
      listStockMovements(),
      this.refreshAuditLogs()
    ]);
    const data = {
      items,
      categories,
      locations,
      movements,
      auditLogs: this.auditLogs
    };
    return JSON.stringify(data, null, 2);
  }

  public async importBackup(jsonString: string): Promise<void> {
    const data = JSON.parse(jsonString);
    if (!data || typeof data !== "object" || Array.isArray(data)
      || !["categories", "locations", "items"].some((key) => Array.isArray(data[key]))) {
      throw new Error("O arquivo não contém uma estrutura de backup compatível.");
    }
    if (["categories", "locations", "items"].some((key) => data[key] !== undefined && !Array.isArray(data[key]))) {
      throw new Error("O backup contém uma lista de dados em formato inválido.");
    }

    // Mapeia ids antigos -> ids novos para que os itens apontem para as taxonomias recém-criadas.
    const categoryIds = new Map<string, string>();
    const locationIds = new Map<string, string>();

    if (Array.isArray(data.categories)) {
      for (const [index, cat] of data.categories.entries()) {
        const name = typeof cat?.name === "string" ? cat.name.trim() : "";
        if (!name) throw new Error(`A categoria ${index + 1} não possui um nome válido.`);
        const existing = this.categories.find((entry) => normalizeName(entry.name) === normalizeName(name));
        const target = existing ?? await this.addCategory(name);
        if (cat.id) categoryIds.set(String(cat.id), target.id);
      }
    }
    if (Array.isArray(data.locations)) {
      for (const [index, loc] of data.locations.entries()) {
        const name = typeof loc?.name === "string" ? loc.name.trim() : "";
        if (!name) throw new Error(`A estante ${index + 1} não possui um nome válido.`);
        const existing = this.locations.find((entry) => normalizeName(entry.name) === normalizeName(name));
        const target = existing ?? await this.addLocation(name);
        if (loc.id) locationIds.set(String(loc.id), target.id);
      }
    }
    if (Array.isArray(data.items)) {
      for (const [index, item] of data.items.entries()) {
        try {
          await this.createItem({
            name: item.name,
            code: item.code,
            description: item.description,
            categoryId: categoryIds.get(String(item.categoryId)) ?? item.categoryId,
            categoryName: item.category?.name,
            locationId: locationIds.get(String(item.locationId)) ?? item.locationId,
            locationName: item.location?.name,
            quantity: item.quantity,
            minQuantity: item.minQuantity,
            unit: item.unit,
            supplier: item.supplier,
            price: item.price ?? null
          });
        } catch (error) {
          const detail = error instanceof Error ? error.message : "erro desconhecido";
          throw new Error(`Importação parcial: falha ao restaurar a publicação ${index + 1}: ${detail}. Registros anteriores podem já ter sido restaurados.`);
        }
      }
    }
  }
}

export const coreStore = new ItemHubStore();
export { calculatorWrapper };
