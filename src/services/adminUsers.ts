import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  Timestamp,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Unsubscribe
} from "firebase/firestore";
import { auth, db } from "../firebase/config.js";
import { trackSyncOperation } from "./syncStatus.js";
import type { AppRole } from "../permissions.js";

export type { AppRole };
export type UserStatusFilter = "ALL" | "ACTIVE" | "BLOCKED";

export interface AdminUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  role: AppRole;
  status: "PENDING" | "APPROVED" | "REJECTED" | "BLOCKED" | "REMOVED";
  active: boolean;
  lastAccess: string | null;
  roleChangedByName: string;
  blockedChangedByName: string;
  removed: boolean;
}

export interface AdminUsersPage {
  users: AdminUser[];
  lastVisible: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

function toAdminUser(uid: string, data: DocumentData): AdminUser {
  const rawStatus = String(data.status || "").toUpperCase();
  const status = rawStatus === "PENDING"
    || rawStatus === "APPROVED"
    || rawStatus === "REJECTED"
    || rawStatus === "BLOCKED"
    || rawStatus === "REMOVED"
      ? rawStatus
      : data.active === false ? "BLOCKED" : "APPROVED";
  const removed = data.removido === true || status === "REMOVED";
  const lastAccess = data.ultimoAcessoEm instanceof Timestamp
    ? data.ultimoAcessoEm.toDate().toISOString()
    : null;
  return {
    uid,
    displayName: String(data.displayName || "Usuário"),
    email: String(data.email || ""),
    photoURL: String(data.photoURL || ""),
    role: String(data.role || "USER").toUpperCase() as AppRole,
    status,
    active: data.active !== false && status !== "BLOCKED" && !removed,
    lastAccess,
    roleChangedByName: String(data.papelAlteradoPorNome || ""),
    blockedChangedByName: String(data.bloqueioAlteradoPorNome || data.removidoPorNome || ""),
    removed
  };
}

export async function getAdminUser(uid: string): Promise<AdminUser | null> {
  const snapshot = await getDoc(doc(db, "users", uid));
  return snapshot.exists() ? toAdminUser(snapshot.id, snapshot.data()) : null;
}

export function subscribeAdminUsers(
  filters: { role: AppRole | "ALL"; status: UserStatusFilter },
  pageSize: number,
  cursor: QueryDocumentSnapshot<DocumentData> | null,
  onPage: (page: AdminUsersPage) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const constraints = [];
  if (filters.role !== "ALL") constraints.push(where("role", "==", filters.role));
  if (filters.status !== "ALL") constraints.push(where("active", "==", filters.status === "ACTIVE"));
  constraints.push(orderBy("ultimoAcessoEm", "desc"));
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(pageSize + 1));

  return onSnapshot(
    query(collection(db, "users"), ...constraints),
    (snapshot) => {
      const visibleDocs = snapshot.docs.slice(0, pageSize);
      const docs = visibleDocs.map((entry) => toAdminUser(entry.id, entry.data()));
      onPage({
        users: docs,
        lastVisible: visibleDocs.length ? visibleDocs[visibleDocs.length - 1] : null,
        hasMore: snapshot.docs.length > pageSize
      });
    },
    onError
  );
}

async function postAdminAction(path: string, body: Record<string, unknown>): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error("Sua sessão expirou. Entre novamente para continuar.");
  const token = await user.getIdToken();
  const response = await trackSyncOperation(() => fetch(path, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  }));
  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = result && typeof result === "object" && "error" in result
      ? String(result.error)
      : "Não foi possível concluir a ação administrativa.";
    throw new Error(message);
  }
}

export function updateUserRole(targetUid: string, role: AppRole): Promise<void> {
  return postAdminAction("/api/set-role", { targetUid, role });
}

export function setUserBlocked(targetUid: string, blocked: boolean): Promise<void> {
  return postAdminAction("/api/set-blocked", { targetUid, blocked });
}

export function removeUserAccess(targetUid: string): Promise<void> {
  return postAdminAction("/api/remove-user", { targetUid });
}
