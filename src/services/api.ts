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
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe
} from "firebase/firestore";
import { calculatorWrapper } from "../lib/calculatorWrapper.js";
import { auth, db } from "../firebase/config.js";
import { getUserClaims } from "./claims.js";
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
  createdAt: string;
}

export interface AuditLog {
  id: string;
  userId?: string;
  userName?: string;
  user?: { id: string; name: string; email: string };
  action: string;
  entity: string;
  entityId?: string;
  userRole?: string;
  details: string;
  changes?: Array<{ field: string; before: string; after: string }>;
  createdAt: string;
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
    await batch.commit();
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

  public async refreshAll() {
    if (!auth.currentUser) return;
    await Promise.allSettled([
      this.refreshItems(),
      this.refreshCategories(),
      this.refreshLocations(),
      this.refreshMovements(),
      this.refreshNotifications(),
      this.refreshCalcHistory(),
      this.refreshAuditLogs()
    ]);
  }

  public async refreshItems() {
    try {
      this.items = await listItems();
    } catch (err) {
      console.warn("Aviso: falha ao carregar itens:", err);
    }
  }

  private async loadTaxonomy(kind: TaxonomyKind): Promise<Category[]> {
    const snapshot = await getDocs(query(collection(db, kind), orderBy("nome")));
    return snapshot.docs.map((entry) => {
      const data = entry.data();
      return {
        id: entry.id,
        name: String(data.nome ?? ""),
        createdBy: typeof data.criadoPor === "string" ? data.criadoPor : undefined,
        createdByName: typeof data.criadoPorNome === "string" ? data.criadoPorNome : undefined,
        updatedBy: typeof data.atualizadoPor === "string" ? data.atualizadoPor : undefined,
        updatedByName: typeof data.atualizadoPorNome === "string" ? data.atualizadoPorNome : undefined,
        createdAt: data.criadoEm ? toIso(data.criadoEm) : undefined,
        updatedAt: data.atualizadoEm ? toIso(data.atualizadoEm) : undefined
      };
    });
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
      const snapshot = await getDocs(query(collection(db, "notifications"), orderBy("criadoEm", "desc"), limit(100)));
      this.notifications = snapshot.docs.map((entry) => toNotification(entry.id, entry.data()));
    } catch (err) {
      console.warn("Aviso: falha ao carregar notificações:", err);
    }
  }

  /** Atualização em tempo real das notificações (substitui o polling a cada 5 s do backend). */
  public subscribeNotifications(onChange: (list: Notification[]) => void): Unsubscribe {
    return onSnapshot(
      query(collection(db, "notifications"), orderBy("criadoEm", "desc"), limit(100)),
      (snapshot) => {
        this.notifications = snapshot.docs.map((entry) => toNotification(entry.id, entry.data()));
        onChange([...this.notifications]);
      },
      (err) => console.warn("Aviso: falha ao acompanhar notificações:", err)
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

  public async refreshCalcHistory() {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const snapshot = await getDocs(
        query(collection(db, "users", user.uid, "calculatorHistory"), orderBy("criadoEm", "desc"), limit(50))
      );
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
    } catch (err) {
      console.warn("Aviso: falha ao carregar histórico da calculadora:", err);
    }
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
      const snapshot = await getDocs(query(collection(db, "auditLogs"), orderBy("criadoEm", "desc"), limit(200)));
      this.auditLogs = snapshot.docs.map((entry) => {
        const data = entry.data();
        return {
          id: entry.id,
          userId: String(data.userId ?? ""),
          userName: String(data.userName ?? "Sistema"),
          userRole: String(data.userRole ?? "USER"),
          action: String(data.action ?? ""),
          entity: String(data.entity ?? ""),
          entityId: String(data.entityId ?? ""),
          details: String(data.details ?? ""),
          changes: Array.isArray(data.changes) ? data.changes : [],
          createdAt: toIso(data.criadoEm)
        };
      });
    } catch (err) {
      console.warn("Aviso: falha ao carregar logs de auditoria:", err);
    }
  }

  public checkStockAlerts() {
    this.refreshNotifications().catch(() => {});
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
    action: string,
    entity: string,
    details: string,
    entityId = "",
    changes: Array<{ field: string; before: string; after: string }> = []
  ) {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const claims = await getUserClaims(user);
      await addDoc(collection(db, "auditLogs"), {
        userId: user.uid,
        userName: (user.displayName || user.email || "Usuário").slice(0, 160),
        userRole: claims.role,
        action: action.slice(0, 60),
        entity: entity.slice(0, 60),
        entityId: entityId.slice(0, 128),
        details: details.slice(0, 500),
        changes: changes.slice(0, 30).map((change) => ({
          field: change.field.slice(0, 100),
          before: change.before.slice(0, 500),
          after: change.after.slice(0, 500)
        })),
        criadoEm: serverTimestamp()
      });
    } catch (err) {
      console.warn("Aviso: não foi possível registrar a auditoria:", err);
    }
  }

  private async notify(title: string, message: string, type: "INFO" | "WARNING" | "CRITICAL") {
    const user = auth.currentUser;
    if (!user) return;
    try {
      await addDoc(collection(db, "notifications"), {
        title: title.slice(0, 120),
        message: message.slice(0, 400),
        type,
        isRead: false,
        criadoPor: user.uid,
        criadoEm: serverTimestamp()
      });
    } catch (err) {
      console.warn("Aviso: não foi possível criar a notificação:", err);
    }
  }

  // Itens (Firestore + Storage)
  public async createItem(itemData: ItemInput, image?: File) {
    const created = await createFirestoreItem(this.withTaxonomyNames(itemData), image);
    void this.audit("CREATE", "Item", `Criou "${created.name}" (${created.code})`, created.id);
    return created;
  }

  public async updateItem(id: string, updatedData: Partial<Item>, image?: File) {
    const currentItem = await getFirestoreItem(id);
    if (!currentItem) {
      throw new Error("Publicação não encontrada para edição.");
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
    await updateFirestoreItem(id, input, image);
    const changeableFields: Array<keyof Item> = [
      "name", "code", "description", "categoryId", "locationId", "quantity",
      "minQuantity", "unit", "supplier", "price"
    ];
    const changes = changeableFields
      .filter((field) => currentItem[field] !== merged[field])
      .map((field) => ({
        field,
        before: String(currentItem[field] ?? ""),
        after: String(merged[field] ?? "")
      }));
    void this.audit("UPDATE", "Item", `Editou "${merged.name}" (${merged.code})`, id, changes);
  }

  public async deleteItem(id: string) {
    const existing = this.items.find((entry) => entry.id === id);
    await deleteFirestoreItem(id);
    void this.audit("DELETE", "Item", `Excluiu "${existing?.name ?? id}"`, id);
    return true;
  }

  public async registerStockMovement(itemId: string, qty: number, type: 'ENTRADA' | 'SAIDA' | 'AJUSTE', reason: string) {
    const item = this.items.find((entry) => entry.id === itemId) ?? await getFirestoreItem(itemId);
    if (!item) throw new Error("Publicação não encontrada.");
    const mov = await registerFirestoreStockMovement(item, qty, type, reason);

    const next = mov.nextQuantity ?? 0;
    if (next <= 0) {
      void this.notify("Estoque zerado", `"${item.name}" está sem exemplares.`, "CRITICAL");
    } else if (next <= item.minQuantity) {
      void this.notify("Estoque baixo", `"${item.name}" chegou a ${next} ${item.unit} (mínimo ${item.minQuantity}).`, "WARNING");
    }
    void this.audit("STOCK_MOVEMENT", "Item", `${type} de ${qty} em "${item.name}": ${reason}`, item.id);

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
      const ref = await addDoc(collection(db, kind), {
        nome: name,
        nomeNormalizado: normalized,
        criadoPor: user.uid,
        criadoPorNome: (user.displayName || user.email || "Usuário desconhecido").slice(0, 160),
        atualizadoPor: user.uid,
        atualizadoPorNome: (user.displayName || user.email || "Usuário desconhecido").slice(0, 160),
        criadoEm: serverTimestamp(),
        atualizadoEm: serverTimestamp()
      });
      void this.audit("CREATE", kind === "categories" ? "Categoria" : "Estante", `Criou "${name}"`, ref.id);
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
      await updateDoc(doc(db, kind, id), {
        nome: name,
        nomeNormalizado: normalized,
        atualizadoPor: user.uid,
        atualizadoPorNome: (user.displayName || user.email || "Usuário desconhecido").slice(0, 160),
        atualizadoEm: serverTimestamp()
      });
      void this.audit("UPDATE", kind === "categories" ? "Categoria" : "Estante", `Renomeou para "${name}"`, id);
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
      await deleteDoc(doc(db, kind, id));
      void this.audit("DELETE", kind === "categories" ? "Categoria" : "Estante", `Excluiu "${label}"`, id);
    } catch (error) {
      throw friendlyError(error, "Não foi possível excluir o registro.");
    }
  }

  public async addCategory(name: string) {
    const created = await this.addTaxonomy("categories", name);
    await this.refreshCategories();
    return created;
  }

  public async updateCategory(id: string, name: string) {
    const updated = await this.renameTaxonomy("categories", id, name);
    await this.refreshCategories();
    return updated;
  }

  public async deleteCategory(id: string) {
    await this.removeTaxonomy("categories", id);
    await this.refreshCategories();
  }

  public async addLocation(name: string) {
    const created = await this.addTaxonomy("locations", name);
    await this.refreshLocations();
    return created;
  }

  public async updateLocation(id: string, name: string) {
    const updated = await this.renameTaxonomy("locations", id, name);
    await this.refreshLocations();
    return updated;
  }

  public async deleteLocation(id: string) {
    await this.removeTaxonomy("locations", id);
    await this.refreshLocations();
  }

  // Calculadora (histórico por usuário: users/{uid}/calculatorHistory)
  public async addCalcRow(operation: string, inputs: string, result: string) {
    const user = requireUser();
    const ref = await addDoc(collection(db, "users", user.uid, "calculatorHistory"), {
      operation: operation.slice(0, 80),
      inputs: inputs.slice(0, 300),
      result: result.slice(0, 120),
      criadoEm: serverTimestamp()
    });
    await this.refreshCalcHistory();
    return this.calcHistory.find((row) => row.id === ref.id) as CalcHistory;
  }

  public async clearCalcHistory() {
    const user = requireUser();
    const snapshot = await getDocs(collection(db, "users", user.uid, "calculatorHistory"));
    for (let start = 0; start < snapshot.docs.length; start += BATCH_LIMIT) {
      const batch = writeBatch(db);
      snapshot.docs.slice(start, start + BATCH_LIMIT).forEach((entry) => batch.delete(entry.ref));
      await batch.commit();
    }
    await this.refreshCalcHistory();
  }

  public async deleteCalcRow(id: string) {
    const user = requireUser();
    await deleteDoc(doc(db, "users", user.uid, "calculatorHistory", id));
    await this.refreshCalcHistory();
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
      await batch.commit();
    }
    await this.refreshNotifications();
  }

  public async clearNotifications() {
    try {
      await deleteCollectionDocs("notifications");
    } catch (error) {
      throw friendlyError(error, "Não foi possível limpar as notificações.");
    }
    await this.refreshNotifications();
  }

  public async clearAuditLogs() {
    try {
      await deleteCollectionDocs("auditLogs");
    } catch (error) {
      throw friendlyError(error, "Não foi possível limpar os logs.");
    }
    await this.refreshAuditLogs();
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
    void this.audit("RESET", "Sistema", "Redefiniu os dados operacionais do sistema");
    await this.refreshAll();
  }

  public exportBackup() {
    const data = {
      items: this.items,
      categories: this.categories,
      locations: this.locations,
      movements: this.movements,
      auditLogs: this.auditLogs
    };
    return JSON.stringify(data, null, 2);
  }

  public async importBackup(jsonString: string) {
    try {
      const data = JSON.parse(jsonString);
      // Mapeia ids antigos -> ids novos para que os itens apontem para as taxonomias recém-criadas.
      const categoryIds = new Map<string, string>();
      const locationIds = new Map<string, string>();

      if (Array.isArray(data.categories)) {
        for (const cat of data.categories) {
          const existing = this.categories.find((entry) => normalizeName(entry.name) === normalizeName(String(cat.name)));
          const target = existing ?? await this.addCategory(String(cat.name)).catch(() => undefined);
          if (target && cat.id) categoryIds.set(String(cat.id), target.id);
        }
      }
      if (Array.isArray(data.locations)) {
        for (const loc of data.locations) {
          const existing = this.locations.find((entry) => normalizeName(entry.name) === normalizeName(String(loc.name)));
          const target = existing ?? await this.addLocation(String(loc.name)).catch(() => undefined);
          if (target && loc.id) locationIds.set(String(loc.id), target.id);
        }
      }
      if (Array.isArray(data.items)) {
        for (const item of data.items) {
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
          }).catch(() => {});
        }
      }
      await this.refreshAll();
      return true;
    } catch (e) {
      console.error("Erro ao importar backup:", e);
      return false;
    }
  }
}

export const coreStore = new ItemHubStore();
export { calculatorWrapper };
