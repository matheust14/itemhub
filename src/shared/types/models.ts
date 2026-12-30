export type ItemStatus = "DISPONIVEL" | "ESTOQUE_BAIXO" | "INDISPONIVEL" | "INATIVO";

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
  status: ItemStatus;
  supplier?: string;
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
  type: "ENTRADA" | "SAIDA" | "AJUSTE";
  reason: string;
  userId?: string;
  userName?: string;
  user?: { id: string; name: string; email: string };
  unit?: string;
  minQuantity?: number;
  createdAt: string;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  type?: "INFO" | "WARNING" | "CRITICAL";
  audience?: "ALL" | "ADMIN";
  createdAt: string;
}

export type NoteType = "ANOTACAO" | "OBSERVACAO";

export interface Note {
  id: string;
  title: string;
  text: string;
  type: NoteType;
  pinned: boolean;
  itemId?: string;
  itemName?: string;
  authorId: string;
  authorName?: string;
  createdAt: string;
  updatedAt?: string;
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
  changes?: AuditChange[];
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
