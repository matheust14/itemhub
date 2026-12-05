import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  startAfter,
  Timestamp,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type Unsubscribe
} from "firebase/firestore";
import { db } from "../firebase/config.js";
import type { AuditLog } from "./api.js";

export interface AuditLogsPage {
  logs: AuditLog[];
  lastVisible: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

function isoDate(value: unknown): string {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return "";
}

export function subscribeAuditLogsPage(
  pageSize: number,
  cursor: QueryDocumentSnapshot<DocumentData> | null,
  onPage: (page: AuditLogsPage) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const constraints: QueryConstraint[] = [orderBy("criadoEm", "desc")];
  if (cursor) constraints.push(startAfter(cursor));
  constraints.push(limit(pageSize + 1));

  return onSnapshot(
    query(collection(db, "auditLogs"), ...constraints),
    (snapshot) => {
      const visibleDocs = snapshot.docs.slice(0, pageSize);
      onPage({
        logs: visibleDocs.map((entry) => {
          const data = entry.data();
          return {
            id: entry.id,
            userId: String(data.userId || ""),
            userName: String(data.userName || "Sistema"),
            userRole: String(data.userRole || "USER"),
            action: String(data.action || ""),
            entity: String(data.entity || ""),
            entityId: String(data.entityId || ""),
            details: String(data.details || ""),
            changes: Array.isArray(data.changes) ? data.changes : [],
            createdAt: isoDate(data.criadoEm)
          };
        }),
        lastVisible: visibleDocs.length ? visibleDocs[visibleDocs.length - 1] : null,
        hasMore: snapshot.docs.length > pageSize
      });
    },
    onError
  );
}
