import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { useCallback, useEffect, useState } from "react";

import type { Item } from "@/shared/types";

import type { ItemFilters } from "../services/items.js";
import { subscribeItemsPage } from "../services/items.js";

export function useItemsListing(filters: ItemFilters, pageSize: number) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursor, setPageCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursors, setPageCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([]);

  const { categoryId, locationId, status, namePrefix } = filters;

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    return subscribeItemsPage(
      { categoryId, locationId, status, namePrefix },
      pageSize,
      pageCursor,
      (page) => {
        setItems(page.items);
        setLastVisible(page.lastVisible);
        setHasMore(page.hasMore);
        setLoading(false);
      },
      (error) => {
        console.error("Falha ao carregar itens do Firestore:", error);
        setLoadError("Não foi possível carregar as publicações. Verifique a conexão e tente novamente.");
        setLoading(false);
      }
    );
  }, [categoryId, locationId, namePrefix, pageCursor, pageSize, refreshKey, status]);

  const resetPagination = useCallback(() => {
    setPageCursor(null);
    setPageCursors([]);
  }, []);

  const refresh = useCallback(() => {
    setLoading(true);
    setLoadError("");
    setRefreshKey((current) => current + 1);
  }, []);

  const reload = useCallback(() => setRefreshKey((current) => current + 1), []);

  const goToNextPage = useCallback(() => {
    if (!lastVisible || !hasMore) return;
    setPageCursors((cursors) => [...cursors, lastVisible]);
    setPageCursor(lastVisible);
  }, [hasMore, lastVisible]);

  const goToPreviousPage = useCallback(() => {
    const previousCursors = pageCursors.slice(0, -1);
    setPageCursors(previousCursors);
    setPageCursor(previousCursors.length ? previousCursors[previousCursors.length - 1] : null);
  }, [pageCursors]);

  return {
    items,
    setItems,
    loading,
    loadError,
    refreshKey,
    hasMore,
    pageCursor,
    pageCursors,
    refresh,
    reload,
    resetPagination,
    goToNextPage,
    goToPreviousPage,
  };
}
