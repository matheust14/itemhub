import {
  collection,
  doc,
  type DocumentData,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  type QueryDocumentSnapshot,
  startAfter,
  Timestamp,
  type Unsubscribe,
  where,
} from "firebase/firestore";

import { db } from "@/core/firebase";
import type { AppRole } from "@/core/security";
import { backendRequest, jsonBody } from "@/services/backend.js";
import { trackSyncOperation } from "@/services/syncStatus.js";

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

export interface PendingAccessRequest {
  id: string;
  displayName: string;
}

export interface PendingAccessRequestsUpdate {
  count: number;
  added: PendingAccessRequest[];
}

function toAdminUser(uid: string, data: DocumentData): AdminUser {
  const rawStatus = String(data.status || "").toUpperCase();
  const status =
    rawStatus === "PENDING" ||
    rawStatus === "APPROVED" ||
    rawStatus === "REJECTED" ||
    rawStatus === "BLOCKED" ||
    rawStatus === "REMOVED"
      ? rawStatus
      : data.active === false
        ? "BLOCKED"
        : "APPROVED";
  const removed = data.removido === true || status === "REMOVED";
  const lastAccess =
    data.ultimoAcessoEm instanceof Timestamp ? data.ultimoAcessoEm.toDate().toISOString() : null;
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
    removed,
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
        hasMore: snapshot.docs.length > pageSize,
      });
    },
    onError
  );
}

export function subscribePendingAccessRequests(
  onUpdate: (update: PendingAccessRequestsUpdate) => void,
  onError: (error: Error) => void
): Unsubscribe {
  let hasInitialSnapshot = false;
  const requestsQuery = query(
    collection(db, "accessRequests"),
    where("status", "==", "PENDING"),
    orderBy("requestedAt", "desc"),
    limit(50)
  );
  return onSnapshot(
    requestsQuery,
    (snapshot) => {
      const added = hasInitialSnapshot
        ? snapshot
            .docChanges()
            .filter((change) => change.type === "added")
            .map((change) => ({
              id: change.doc.id,
              displayName: String(change.doc.data().displayName || "Uma pessoa"),
            }))
        : [];
      hasInitialSnapshot = true;
      onUpdate({ count: snapshot.size, added });
    },
    onError
  );
}

async function postAdminAction(path: string, body: Record<string, unknown>): Promise<void> {
  await trackSyncOperation(() =>
    backendRequest(path, {
      method: "POST",
      body: jsonBody(body),
    })
  );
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
