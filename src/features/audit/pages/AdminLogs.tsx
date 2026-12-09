import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { Download, Filter, Printer, Search, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

import { usePermission } from "@/core/security/usePermission.js";
import { DeviceSwitch, useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { generateAuditPdf, saveOrSharePdf } from "@/lib/pdfReport.js";
import { coreStore } from "@/services/api.js";
import {
  type AuditLogFilters,
  getAllAuditLogs,
  getAuditLogsPage,
  getAuditSummary,
  getExistingAuditTargets,
  subscribeAuditLogsPage,
} from "@/services/audit.js";
import { Button, Card, EmptyState, Input, Skeleton, useConfirm, useToast } from "@/shared/components";
import type { AuditLog } from "@/shared/types";

import { AuditFilterSheet } from "../components/AuditFilterSheet.js";
import { AuditLogFiltersPanel, type AuditPeriodFilter } from "../components/AuditLogFiltersPanel.js";
import { AuditLogResults } from "../components/AuditLogResults.js";
import { AuditSummaryCards } from "../components/AuditSummaryCards.js";

// 4. Logs de Auditoria para Admin
export const AdminLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState<AuditPeriodFilter>("ALL");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [summary, setSummary] = useState<{
    actionsToday: number;
    activeUsers: number;
    deletions: number;
  } | null>(null);
  const [summaryRefresh, setSummaryRefresh] = useState(0);
  const [exporting, setExporting] = useState<"CSV" | "PDF" | null>(null);
  const [existingTargets, setExistingTargets] = useState<Set<string>>(new Set());
  const filterScope = useRef(0);
  const device = useDevice();
  const { showToast } = useToast();
  const { user } = useAuth();
  const canClearAudit = usePermission("clearAudit");
  const { confirm, dialog } = useConfirm();

  const filters = useMemo<AuditLogFilters>(() => {
    let from: Date | undefined;
    let to: Date | undefined;
    const now = new Date();
    if (periodFilter === "TODAY") {
      from = new Date(now);
      from.setHours(0, 0, 0, 0);
      to = new Date(from);
      to.setDate(to.getDate() + 1);
    } else if (periodFilter === "7" || periodFilter === "30") {
      from = new Date(now);
      from.setDate(from.getDate() - Number(periodFilter));
    } else if (periodFilter === "CUSTOM") {
      if (customStart) from = new Date(`${customStart}T00:00:00`);
      if (customEnd) {
        to = new Date(`${customEnd}T00:00:00`);
        to.setDate(to.getDate() + 1);
      }
    }
    return {
      action: actionFilter || undefined,
      entity: entityFilter || undefined,
      userId: userFilter || undefined,
      from,
      to,
    };
  }, [actionFilter, customEnd, customStart, entityFilter, periodFilter, userFilter]);

  const resetFilteredPage = () => {
    filterScope.current += 1;
    setLogs([]);
    setLastVisible(null);
    setHasMore(false);
    setExpandedLogId(null);
    setExistingTargets(new Set());
  };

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

  const searchFilteredLogs = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return logs;
    return logs.filter((log) =>
      [
        log.action,
        log.entity,
        log.details,
        log.userName,
        log.userRole,
        ...(log.changes || []).flatMap((change) => [change.field, change.before, change.after]),
      ].some((value) =>
        String(value || "")
          .toLocaleLowerCase("pt-BR")
          .includes(term)
      )
    );
  }, [logs, search]);

  const userOptions = useMemo(() => {
    const options = new Map<string, string>();
    logs.forEach((log) => {
      if (log.userId) options.set(log.userId, log.userName || "Usuário desconhecido");
    });
    if (userFilter && !options.has(userFilter)) options.set(userFilter, "Usuário selecionado");
    return [...options.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [logs, userFilter]);

  const exportLogs = async () => {
    const allLogs = await getAllAuditLogs(filters);
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return term
      ? allLogs.filter((log) =>
          [
            log.action,
            log.entity,
            log.details,
            log.userName,
            log.userRole,
            ...(log.changes || []).flatMap((change) => [change.field, change.before, change.after]),
          ].some((value) =>
            String(value || "")
              .toLocaleLowerCase("pt-BR")
              .includes(term)
          )
        )
      : allLogs;
  };

  const handleExportCSV = async () => {
    setExporting("CSV");
    try {
      const exportData = await exportLogs();
      if (exportData.length === 0) {
        showToast("Nenhum registro corresponde aos filtros atuais.", "warning");
        return;
      }
      const csvCell = (value: unknown) => {
        const text = String(value ?? "").replace(/^[\u0000-\u0020]*[=+\-@]/, (prefix) => `'${prefix}`);
        return `"${text.replace(/"/g, '""')}"`;
      };
      const rows = [
        ["Data", "Usuário", "Papel", "Ação", "Entidade", "ID da entidade", "Detalhes", "Alterações"]
          .map(csvCell)
          .join(","),
        ...exportData.map((log) =>
          [
            new Date(log.createdAt).toLocaleString("pt-BR"),
            log.userName,
            log.userRole,
            log.action,
            log.entity,
            log.entityId,
            log.details,
            JSON.stringify(log.changes || []),
          ]
            .map(csvCell)
            .join(",")
        ),
      ];
      const blob = new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `itemhub_auditoria_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      await coreStore.recordAuditEvent(
        "EXPORT",
        "AuditLog",
        `Exportou ${exportData.length} registros em CSV.`
      );
      setSummaryRefresh((value) => value + 1);
      showToast("Logs exportados em CSV!", "success");
    } catch (error) {
      console.error("Falha ao exportar os logs em CSV:", error);
      showToast(
        error instanceof Error ? error.message : "Não foi possível exportar os logs em CSV.",
        "error"
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportPDF = async () => {
    setExporting("PDF");
    try {
      const exportData = await exportLogs();
      if (exportData.length === 0) {
        showToast("Nenhum registro corresponde aos filtros atuais.", "warning");
        return;
      }

      const activeFilters: string[] = [];
      if (periodFilter !== "ALL") activeFilters.push(`Período: ${periodFilter}`);
      if (actionFilter) activeFilters.push(`Ação: ${actionFilter}`);
      if (entityFilter) activeFilters.push(`Entidade: ${entityFilter}`);
      if (search.trim()) activeFilters.push(`Busca: "${search.trim()}"`);

      const { fileName, doc } = await generateAuditPdf({
        logs: exportData,
        generatedBy: user?.displayName || user?.email || "Administrador",
        filterSummary: activeFilters.length ? activeFilters.join(" · ") : undefined,
      });

      await saveOrSharePdf({
        doc,
        fileName,
        shareTitle: "Trilha de Auditoria",
        isCompact: device.isCompact,
      });
      await coreStore.recordAuditEvent(
        "EXPORT",
        "AuditLog",
        `Exportou ${exportData.length} registros em PDF.`
      );
      setSummaryRefresh((value) => value + 1);
      showToast("Logs exportados em PDF!", "success");
    } catch (error) {
      console.error("Falha ao exportar os logs em PDF:", error);
      showToast(
        error instanceof Error ? error.message : "Não foi possível exportar os logs em PDF.",
        "error"
      );
    } finally {
      setExporting(null);
    }
  };

  const handleClearLogs = async () => {
    await confirm({
      title: "Limpar a trilha de auditoria",
      description:
        "Esta ação remove permanentemente todos os registros de auditoria e não pode ser desfeita.",
      confirmText: "Limpar logs",
      variant: "danger",
      requiredText: "LIMPAR",
      onConfirm: async () => {
        await coreStore.clearAuditLogs();
        resetFilteredPage();
        setRefreshKey((key) => key + 1);
        setSummaryRefresh((value) => value + 1);
        showToast("Trilha de auditoria limpa.", "success");
      },
    });
  };

  const handleLoadMore = async () => {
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
  };

  const filterControls = (
    <AuditLogFiltersPanel
      periodFilter={periodFilter}
      userFilter={userFilter}
      actionFilter={actionFilter}
      entityFilter={entityFilter}
      customStart={customStart}
      customEnd={customEnd}
      userOptions={userOptions}
      onPeriodChange={(value) => {
        resetFilteredPage();
        setPeriodFilter(value);
      }}
      onUserChange={(value) => {
        resetFilteredPage();
        setUserFilter(value);
      }}
      onActionChange={(value) => {
        resetFilteredPage();
        setActionFilter(value);
      }}
      onEntityChange={(value) => {
        resetFilteredPage();
        setEntityFilter(value);
      }}
      onCustomStartChange={(value) => {
        resetFilteredPage();
        setCustomStart(value);
      }}
      onCustomEndChange={(value) => {
        resetFilteredPage();
        setCustomEnd(value);
      }}
    />
  );

  return (
    <Card className="space-y-5">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-ink">Trilha de auditoria</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Registro somente leitura das ações realizadas no ItemHub.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canClearAudit && (
              <Button variant="danger" size="sm" onClick={handleClearLogs}>
                <Trash2 className="w-3.5 h-3.5" />
                Limpar logs
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={handleExportCSV} isLoading={exporting === "CSV"}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="accent" size="sm" onClick={handleExportPDF} isLoading={exporting === "PDF"}>
              <Printer className="w-3.5 h-3.5" /> PDF
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Input
            aria-label="Buscar nos registros"
            placeholder="Buscar ação, usuário ou detalhe..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <DeviceSwitch
            mobile={
              <Button variant="outline" className="w-full" onClick={() => setIsFilterSheetOpen(true)}>
                <Filter className="h-4 w-4" /> Filtros
              </Button>
            }
            desktop={filterControls}
          />
        </div>
      </div>

      <AuditSummaryCards summary={summary} />

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-6 text-center">
          <p className="text-sm text-danger font-medium">{loadError}</p>
          <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>
            Tentar novamente
          </Button>
        </div>
      ) : searchFilteredLogs.length === 0 ? (
        <EmptyState
          icon={<Filter className="w-5 h-5" />}
          title="Nenhum registro de auditoria encontrado"
          description="Ajuste o período ou os filtros selecionados."
        />
      ) : (
        <DeviceSwitch
          mobile={
            <AuditLogResults
              logs={searchFilteredLogs}
              compact
              expandedLogId={expandedLogId}
              existingTargets={existingTargets}
              onToggleExpanded={(logId) => setExpandedLogId(expandedLogId === logId ? null : logId)}
            />
          }
          desktop={
            <AuditLogResults
              logs={searchFilteredLogs}
              compact={false}
              expandedLogId={expandedLogId}
              existingTargets={existingTargets}
              onToggleExpanded={(logId) => setExpandedLogId(expandedLogId === logId ? null : logId)}
            />
          }
        />
      )}

      {!loading && !loadError && hasMore && (
        <div className="flex justify-center border-t border-line pt-4">
          <Button variant="outline" onClick={handleLoadMore} isLoading={loadingMore} className="min-w-44">
            Carregar mais registros
          </Button>
        </div>
      )}

      <AuditFilterSheet isOpen={isFilterSheetOpen} onClose={() => setIsFilterSheetOpen(false)}>
        {filterControls}
      </AuditFilterSheet>
      {dialog}
    </Card>
  );
};
