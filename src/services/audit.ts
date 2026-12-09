import {
  collection,
  doc,
  type DocumentData,
  documentId,
  getCountFromServer,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  type Query,
  query,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
  serverTimestamp,
  startAfter,
  Timestamp,
  type Unsubscribe,
  where,
} from "firebase/firestore";

import { auth, db } from "@/core/firebase";
import type { AuditLog } from "@/shared/types";

import { getActorName, getUserClaims } from "./claims.js";

export interface AuditLogsPage {
  logs: AuditLog[];
  lastVisible: QueryDocumentSnapshot<DocumentData, DocumentData> | null;
  hasMore: boolean;
}

export interface AuditLogFilters {
  action?: string;
  entity?: string;
  userId?: string;
  from?: Date;
  to?: Date;
}

export interface AuditSummary {
  actionsToday: number;
  activeUsers: number;
  deletions: number;
}

const SAFE_CHANGE_FIELDS = new Set([
  "name",
  "code",
  "categoryId",
  "locationId",
  "quantity",
  "minQuantity",
  "unit",
  "supplier",
  "price",
  "role",
  "active",
  "description",
  "imageUrl",
]);

export async function createAuditLogWrite(
  action: string,
  entity: string,
  details: string,
  entityId = "",
  changes: Array<{ field: string; before: string; after: string }> = []
) {
  const user = auth.currentUser;
  if (!user) throw new Error("Sua sessão expirou. Entre novamente para continuar.");
  const [claims, actorName] = await Promise.all([getUserClaims(user), getActorName(user)]);
  return {
    ref: doc(collection(db, "auditLogs")),
    data: {
      userId: user.uid,
      userName: actorName,
      userRole: claims.role,
      action: action.slice(0, 60),
      entity: entity.slice(0, 60),
      entityId: entityId.slice(0, 128),
      details: details.slice(0, 500),
      changes: changes
        .filter((change) => SAFE_CHANGE_FIELDS.has(change.field))
        .slice(0, 10)
        .map((change) => ({
          field: change.field.slice(0, 100),
          before: change.before.slice(0, 200),
          after: change.after.slice(0, 200),
        })),
      criadoEm: serverTimestamp(),
    },
  };
}

function isoDate(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return "";
}

export function parseAuditLog(id: string, data: DocumentData): AuditLog {
  const changes = Array.isArray(data.changes)
    ? data.changes
        .filter(
          (entry: unknown): entry is Record<string, unknown> => typeof entry === "object" && entry !== null
        )
        .filter((entry: Record<string, unknown>) => SAFE_CHANGE_FIELDS.has(String(entry.field || "")))
        .slice(0, 10)
        .map((entry: Record<string, unknown>) => {
          const field = String(entry.field || "");
          const before = String(entry.before || "");
          const after = String(entry.after || "");
          const descriptionState = (value: string) =>
            value === "Vazia" || value === "Preenchida" ? value : value ? "Preenchida" : "Vazia";
          return {
            field,
            before: (field === "description" ? descriptionState(before) : before).slice(0, 200),
            after: (field === "description" ? descriptionState(after) : after).slice(0, 200),
          };
        })
    : [];
  return {
    id,
    userId: String(data.userId || "").slice(0, 128),
    userName: String(data.userName || "Sistema").slice(0, 160),
    userRole: String(data.userRole || "USER").slice(0, 32),
    action: String(data.action || "").slice(0, 60),
    entity: String(data.entity || "").slice(0, 60),
    entityId: String(data.entityId || "").slice(0, 128),
    details: String(data.details || "").slice(0, 500),
    changes,
    createdAt: isoDate(data.criadoEm),
  };
}

function auditQuery(
  filters: AuditLogFilters,
  pageSize: number,
  cursor?: QueryDocumentSnapshot<DocumentData, DocumentData> | null
): Query<DocumentData, DocumentData> {
  const constraints: QueryConstraint[] = [];
  if (filters.action) constraints.push(where("action", "==", filters.action));
  if (filters.entity) constraints.push(where("entity", "==", filters.entity));
  if (filters.userId) constraints.push(where("userId", "==", filters.userId));
  if (filters.from) constraints.push(where("criadoEm", ">=", Timestamp.fromDate(filters.from)));
  if (filters.to) constraints.push(where("criadoEm", "<", Timestamp.fromDate(filters.to)));
  constraints.push(orderBy("criadoEm", "desc"));
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(pageSize + 1));
  return query(collection(db, "auditLogs"), ...constraints);
}

function toPage(snapshot: QuerySnapshot<DocumentData, DocumentData>, pageSize: number): AuditLogsPage {
  const visibleDocs = snapshot.docs.slice(0, pageSize);
  return {
    logs: visibleDocs.map((entry) => parseAuditLog(entry.id, entry.data())),
    lastVisible: visibleDocs.length ? visibleDocs[visibleDocs.length - 1] : null,
    hasMore: snapshot.docs.length > pageSize,
  };
}

export function subscribeAuditLogsPage(
  pageSize: number,
  filters: AuditLogFilters,
  onPage: (page: AuditLogsPage) => void,
  onError: (error: Error) => void
): Unsubscribe {
  return onSnapshot(auditQuery(filters, pageSize), (snapshot) => onPage(toPage(snapshot, pageSize)), onError);
}

export async function getAuditLogsPage(
  pageSize: number,
  cursor: QueryDocumentSnapshot<DocumentData, DocumentData>,
  filters: AuditLogFilters
): Promise<AuditLogsPage> {
  const snapshot = await getDocs(auditQuery(filters, pageSize, cursor));
  return toPage(snapshot, pageSize);
}

export async function getExistingAuditTargets(logs: AuditLog[]): Promise<Set<string>> {
  const targets = new Set<string>();
  const itemIds = [
    ...new Set(
      logs
        .filter((log) => log.entity === "Item" && log.entityId && log.action !== "DELETE")
        .map((log) => log.entityId)
    ),
  ];
  const userIds = [
    ...new Set(
      logs
        .filter((log) => log.entity === "User" && log.entityId && log.action !== "USER_REMOVAL")
        .map((log) => log.entityId)
    ),
  ];

  const checkCollection = async (name: "items" | "users", ids: string[]) => {
    for (let start = 0; start < ids.length; start += 30) {
      const batch = ids.slice(start, start + 30);
      const snapshot = await getDocs(query(collection(db, name), where(documentId(), "in", batch)));
      snapshot.docs.forEach((entry) => targets.add(`${name === "items" ? "Item" : "User"}:${entry.id}`));
    }
  };
  await Promise.all([checkCollection("items", itemIds), checkCollection("users", userIds)]);
  return targets;
}

export async function getAllAuditLogs(filters: AuditLogFilters): Promise<AuditLog[]> {
  const allLogs: AuditLog[] = [];
  let cursor: QueryDocumentSnapshot<DocumentData, DocumentData> | null = null;
  let hasMore = true;

  while (hasMore) {
    const snapshot = await getDocs(auditQuery(filters, 500, cursor));
    const page = toPage(snapshot, 500);
    allLogs.push(...page.logs);
    cursor = page.lastVisible;
    hasMore = page.hasMore && cursor !== null;
  }
  return allLogs;
}

export async function getAuditSummary(): Promise<AuditSummary> {
  const now = new Date();
  const startOfDay = new Date(now);
  startOfDay.setHours(0, 0, 0, 0);
  const startOfTomorrow = new Date(startOfDay);
  startOfTomorrow.setDate(startOfTomorrow.getDate() + 1);
  const logs = collection(db, "auditLogs");

  const [todayCount, activeUserCount, deletionsCount, removedUsersCount] = await Promise.all([
    getCountFromServer(
      query(
        logs,
        where("criadoEm", ">=", Timestamp.fromDate(startOfDay)),
        where("criadoEm", "<", Timestamp.fromDate(startOfTomorrow))
      )
    ),
    getCountFromServer(query(collection(db, "users"), where("active", "==", true))),
    getCountFromServer(query(logs, where("action", "==", "DELETE"))),
    getCountFromServer(query(logs, where("action", "==", "USER_REMOVAL"))),
  ]);
  return {
    actionsToday: todayCount.data().count,
    activeUsers: activeUserCount.data().count,
    deletions: deletionsCount.data().count + removedUsersCount.data().count,
  };
}
