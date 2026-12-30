import { Download, Filter, Printer, Search, Trash2, X } from "lucide-react";
import { useMemo, useState } from "react";

import { usePermission } from "@/core/security/usePermission.js";
import { DeviceSwitch, useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { coreStore } from "@/services/api.js";
import type { AuditLogFilters } from "@/services/audit.js";
import {
  Button,
  EmptyState,
  PageHeader,
  SectionPanel,
  Skeleton,
  useConfirm,
  useToast,
} from "@/shared/components";
import { RefShieldIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

import { AuditAnalytics } from "../components/AuditAnalytics.js";
import { AuditFilterSheet } from "../components/AuditFilterSheet.js";
import { AuditLogFiltersPanel, type AuditPeriodFilter } from "../components/AuditLogFiltersPanel.js";
import { AuditLogResults } from "../components/AuditLogResults.js";
import { AuditSummaryCards } from "../components/AuditSummaryCards.js";
import { useAuditExports } from "../hooks/useAuditExports.js";
import { useAuditLogData } from "../hooks/useAuditLogData.js";

// 4. Logs de Auditoria para Admin
export const AdminLogs: React.FC = () => {
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState<AuditPeriodFilter>("ALL");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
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

  const {
    logs,
    loading,
    loadError,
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
  } = useAuditLogData({ filters, showToast });
  const { exporting, handleExportCSV, handleExportPDF } = useAuditExports({
    filters,
    search,
    periodFilter,
    actionFilter,
    entityFilter,
    generatedBy: user?.displayName || user?.email || "Administrador",
    isCompact: device.isCompact,
    showToast,
    onExported: refreshSummary,
    confirm,
  });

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
        refreshSummary();
        showToast("Trilha de auditoria limpa.", "success");
      },
    });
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
    <div className="space-y-6">
      <PageHeader
        icon={RefShieldIcon}
        accent={SECTION_TONES.audit.accent}
        title="Auditoria"
        description="Registro somente leitura das ações realizadas no ItemHub."
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            {canClearAudit && (
              <Button
                variant="outline"
                size="md"
                className="text-danger border-danger/30 hover:bg-danger/10 hover:text-danger"
                onClick={handleClearLogs}
              >
                <Trash2 className="w-4 h-4" />
                Limpar
              </Button>
            )}
            <Button variant="secondary" size="md" onClick={handleExportCSV} isLoading={exporting === "CSV"}>
              <Download className="w-4 h-4" /> CSV
            </Button>
          </div>
        }
        primaryAction={
          <Button variant="primary" size="md" onClick={handleExportPDF} isLoading={exporting === "PDF"}>
            <Printer className="w-4 h-4" /> PDF
          </Button>
        }
      />

      <AuditSummaryCards summary={summary} />

      <AuditAnalytics
        logs={searchFilteredLogs}
        loading={loading}
        selectedAction={actionFilter}
        onToggleAction={(action) => {
          resetFilteredPage();
          setActionFilter(action);
        }}
      />

      <SectionPanel
        accent={SECTION_TONES.audit.accent}
        title="Registros"
        className="!p-0 overflow-hidden"
      >
        <div className="space-y-5 p-4 sm:p-5">
          <div className="flex flex-col gap-3">
            <label className="ih-search w-full">
              <Search className="h-[17px] w-[17px]" aria-hidden="true" />
              <input
                type="text"
                aria-label="Buscar nos registros"
                placeholder="Buscar ação, usuário ou detalhe..."
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink motion-fast"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </label>
            <DeviceSwitch
              mobile={
                <Button variant="outline" className="w-full" onClick={() => setIsFilterSheetOpen(true)}>
                  <Filter className="h-4 w-4" /> Filtros
                </Button>
              }
              desktop={filterControls}
            />
          </div>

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
              icon={Filter}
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
        </div>
      </SectionPanel>
    </div>
  );
};
