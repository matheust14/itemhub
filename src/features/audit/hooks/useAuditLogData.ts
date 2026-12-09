import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  type AuditLogFilters,
  type AuditSummary,
  getAuditLogsPage,
  getAuditSummary,
  getExistingAuditTargets,
  subscribeAuditLogsPage,
} from "@/services/audit.js";
import type { ToastItem } from "@/shared/components";
import type { AuditLog } from "@/shared/types";

interface UseAuditLogDataOptions {
  filters: AuditLogFilters;
  showToast: (message: string, type?: ToastItem["type"]) => void;
}

export function useAuditLogData({ filters, showToast }: UseAuditLogDataOptions) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [summary, setSummary] = useState<AuditSummary | null>(null);
  const [summaryRefresh, setSummaryRefresh] = useState(0);
  const [existingTargets, setExistingTargets] = useState<Set<string>>(new Set());
  const filterScope = useRef(0);

  const refreshSummary = useCallback(() => setSummaryRefresh((value) => value + 1), []);
  const resetFilteredPage = useCallback(() => {
    filterScope.current += 1;
    setLogs([]);
    setLastVisible(null);
    setHasMore(false);
    setExpandedLogId(null);
    setExistingTargets(new Set());
  }, []);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    return subscribeAuditLogsPage(
      50,
      filters,
      (page) => {
        setLogs(page.logs);
        setLastVisible(page.lastVisible);
        setHasMore(page.hasMore);
        setLoading(false);
        const currentScope = filterScope.current;
        void getExistingAuditTargets(page.logs)
          .then((targets) => {
            if (currentScope !== filterScope.current) return;
            setExistingTargets((previous) => new Set([...previous, ...targets]));
          })
          .catch((error) => {
            console.error("Falha ao verificar os destinos dos logs:", error);
            showToast("Não foi possível verificar os links dos registros.", "error");
          });
      },
      (error) => {
        console.error("Falha ao carregar a auditoria:", error);
        setLoadError("Não foi possível carregar a auditoria. Verifique suas permissões e tente novamente.");
        setLoading(false);
      }
    );
  }, [filters, refreshKey, showToast]);

  useEffect(() => {
    void getAuditSummary()
      .then(setSummary)
      .catch((error) => {
        console.error("Falha ao carregar os indicadores da auditoria:", error);
        showToast("Não foi possível carregar os indicadores da auditoria.", "error");
      });
  }, [showToast, summaryRefresh]);

  const handleLoadMore = useCallback(async () => {
    if (!lastVisible || !hasMore || loadingMore) return;
    const scope = filterScope.current;
    setLoadingMore(true);
    try {
      const page = await getAuditLogsPage(50, lastVisible, filters);
      if (scope !== filterScope.current) return;
      setLogs((previous) => [...previous, ...page.logs]);
      setLastVisible(page.lastVisible || lastVisible);
      setHasMore(page.hasMore);
      void getExistingAuditTargets(page.logs)
        .then((targets) => {
          if (scope === filterScope.current) {
            setExistingTargets((previous) => new Set([...previous, ...targets]));
          }
        })
        .catch((error) => {
          console.error("Falha ao verificar os destinos dos logs:", error);
          showToast("Não foi possível verificar os links dos registros.", "error");
        });
    } catch (error) {
      console.error("Falha ao carregar mais logs:", error);
      showToast(
        error instanceof Error ? error.message : "Não foi possível carregar mais registros.",
        "error"
      );
    } finally {
      setLoadingMore(false);
    }
  }, [filters, hasMore, lastVisible, loadingMore, showToast]);

  return {
    logs,
    loading,
    loadError,
    refreshKey,
    setRefreshKey,
    summary,
    existingTargets,
    expandedLogId,
    setExpandedLogId,
    hasMore,
    loadingMore,
    refreshSummary,
    resetFilteredPage,
    handleLoadMore,
  };
}
