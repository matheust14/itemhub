import {
  collection,
  type DocumentData,
  getDocs,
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

export type RequestState = "PENDING" | "APPROVED" | "REJECTED" | "ALL";

export interface AccessRequest {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  photoURL?: string;
  provider: string;
  status: Exclude<RequestState, "ALL">;
  requestedAt?: Timestamp;
  requestCount: number;
  decidedAt?: Timestamp;
  decidedByName?: string;
  decisionNote?: string;
}

export const ACCESS_REQUEST_PAGE_SIZE = 20;

export type AccessRequestCursor = QueryDocumentSnapshot<DocumentData> | null;

export function requestFromDoc(id: string, data: DocumentData): AccessRequest {
  return {
    id,
    userId: String(data.userId || id),
    displayName: String(data.displayName || "Usuário"),
    email: String(data.email || ""),
    photoURL: typeof data.photoURL === "string" ? data.photoURL : undefined,
    provider: String(data.provider || "password"),
    status: data.status === "APPROVED" || data.status === "REJECTED" ? data.status : "PENDING",
    requestedAt: data.requestedAt instanceof Timestamp ? data.requestedAt : undefined,
    requestCount: Number(data.requestCount || 1),
    decidedAt: data.decidedAt instanceof Timestamp ? data.decidedAt : undefined,
    decidedByName: typeof data.decidedByName === "string" ? data.decidedByName : undefined,
    decisionNote: typeof data.decisionNote === "string" ? data.decisionNote : undefined,
  };
}

export function fullDate(value?: Timestamp): string {
  return value ? value.toDate().toLocaleString("pt-BR") : "data indisponível";
}

export function relativeDate(value?: Timestamp): string {
  if (!value) return "data indisponível";
  const minutes = Math.max(0, Math.floor((Date.now() - value.toMillis()) / 60_000));
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  return `há ${days} dia${days === 1 ? "" : "s"}`;
}

function requestConstraints(filter: RequestState) {
  return filter === "ALL"
    ? [orderBy("requestedAt", "desc"), limit(ACCESS_REQUEST_PAGE_SIZE)]
    : [where("status", "==", filter), orderBy("requestedAt", "desc"), limit(ACCESS_REQUEST_PAGE_SIZE)];
}

export function subscribeAccessRequests(
  filter: RequestState,
  onRequests: (requests: AccessRequest[], cursor: AccessRequestCursor, hasMore: boolean) => void,
  onError: (reason: Error) => void
): Unsubscribe {
  const firstPageQuery = query(collection(db, "accessRequests"), ...requestConstraints(filter));
  return onSnapshot(
    firstPageQuery,
    (snapshot) => {
      const currentCursor = snapshot.docs[snapshot.docs.length - 1] || null;
      onRequests(
        snapshot.docs.map((entry) => requestFromDoc(entry.id, entry.data())),
        currentCursor,
        snapshot.size === ACCESS_REQUEST_PAGE_SIZE
      );
    },
    onError
  );
}

export async function getNextAccessRequestPage(
  filter: RequestState,
  cursor: QueryDocumentSnapshot<DocumentData>
) {
  const constraints =
    filter === "ALL"
      ? [orderBy("requestedAt", "desc"), startAfter(cursor), limit(ACCESS_REQUEST_PAGE_SIZE)]
      : [
          where("status", "==", filter),
          orderBy("requestedAt", "desc"),
          startAfter(cursor),
          limit(ACCESS_REQUEST_PAGE_SIZE),
        ];
  return getDocs(query(collection(db, "accessRequests"), ...constraints));
}
