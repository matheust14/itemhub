import type { User } from "firebase/auth";
import { useCallback, useEffect, useState } from "react";

import {
  ACCESS_REQUEST_PAGE_SIZE,
  type AccessRequest,
  type AccessRequestCursor,
  getNextAccessRequestPage,
  requestFromDoc,
  type RequestState,
  subscribeAccessRequests,
} from "../services/accessRequests.js";

export function useAccessRequests(filter: RequestState, user: User | null) {
  const [rows, setRows] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<AccessRequestCursor>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError("");
    setRows([]);
    setCursor(null);
    const unsubscribe = subscribeAccessRequests(
      filter,
      (requests, currentCursor, nextHasMore) => {
        setRows(requests);
        setCursor(currentCursor);
        setHasMore(nextHasMore);
        setLoading(false);
      },
      (reason) => {
        console.error("Não foi possível carregar as solicitações de acesso:", reason);
        setError("Não foi possível carregar as solicitações. Verifique a conexão e tente novamente.");
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [filter, user, reloadVersion]);

  const loadMore = useCallback(async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const page = await getNextAccessRequestPage(filter, cursor);
      setRows((current) => {
        const existing = new Set(current.map((entry) => entry.id));
        return [
          ...current,
          ...page.docs
            .filter((entry) => !existing.has(entry.id))
            .map((entry) => requestFromDoc(entry.id, entry.data())),
        ];
      });
      setCursor(page.docs[page.docs.length - 1] || cursor);
      setHasMore(page.size === ACCESS_REQUEST_PAGE_SIZE);
    } catch (reason) {
      console.error("Não foi possível carregar mais solicitações:", reason);
      setError("Não foi possível carregar mais solicitações.");
    } finally {
      setLoadingMore(false);
    }
  }, [cursor, filter, loadingMore]);

  const retry = useCallback(() => setReloadVersion((current) => current + 1), []);

  return {
    rows,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    retry,
  };
}
