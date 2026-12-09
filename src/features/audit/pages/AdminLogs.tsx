import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { AnimatePresence, motion } from "framer-motion";
import {
  CalendarDays,
  Download,
  ExternalLink,
  Filter,
  Printer,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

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
import { Button, Card, EmptyState, Input, Select, Skeleton, useConfirm, useToast } from "@/shared/components";
import type { AuditLog } from "@/shared/types";

// 4. Logs de Auditoria para Admin
export const AdminLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState<"ALL" | "TODAY" | "7" | "30" | "CUSTOM">("ALL");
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
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
      <Select
        aria-label="Filtrar por período"
        value={periodFilter}
        onChange={(event) => {
          resetFilteredPage();
          setPeriodFilter(event.target.value as typeof periodFilter);
        }}
      >
        <option value="ALL">Todo período</option>
        <option value="TODAY">Hoje</option>
        <option value="7">Últimos 7 dias</option>
        <option value="30">Últimos 30 dias</option>
        <option value="CUSTOM">Período personalizado</option>
      </Select>
      <Select
        aria-label="Filtrar por usuário"
        value={userFilter}
        onChange={(event) => {
          resetFilteredPage();
          setUserFilter(event.target.value);
        }}
      >
        <option value="">Todos os usuários</option>
        {userOptions.map(([uid, name]) => (
          <option key={uid} value={uid}>
            {name}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Filtrar por ação"
        value={actionFilter}
        onChange={(event) => {
          resetFilteredPage();
          setActionFilter(event.target.value);
        }}
      >
        <option value="">Todas as ações</option>
        {[
          "CREATE",
          "UPDATE",
          "DELETE",
          "STOCK_MOVEMENT",
          "ROLE_CHANGE",
          "BLOCK",
          "UNBLOCK",
          "USER_REMOVAL",
          "LOGIN",
          "LOGIN_REQUEST",
          "ACCESS_APPROVED",
          "ACCESS_REJECTED",
          "EXPORT",
          "RESET",
        ].map((action) => (
          <option key={action} value={action}>
            {action.replace(/_/g, " ")}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Filtrar por entidade"
        value={entityFilter}
        onChange={(event) => {
          resetFilteredPage();
          setEntityFilter(event.target.value);
        }}
      >
        <option value="">Todas as entidades</option>
        {["Item", "Categoria", "Estante", "User", "AccessRequest", "Sistema", "AuditLog"].map((entity) => (
          <option key={entity} value={entity}>
            {entity}
          </option>
        ))}
      </Select>
      {periodFilter === "CUSTOM" && (
        <div className="grid grid-cols-2 gap-2.5 sm:col-span-2 lg:col-span-4">
          <Input
            type="date"
            aria-label="Data inicial"
            value={customStart}
            onChange={(event) => {
              resetFilteredPage();
              setCustomStart(event.target.value);
            }}
          />
          <Input
            type="date"
            aria-label="Data final"
            value={customEnd}
            onChange={(event) => {
              resetFilteredPage();
              setCustomEnd(event.target.value);
            }}
          />
        </div>
      )}
    </div>
  );

  const renderLogCard = (log: AuditLog, compact: boolean) => {
    const actionTones: Record<string, string> = {
      CREATE: "border-success/25 bg-success/10 text-success",
      UPDATE: "border-warning/25 bg-warning/10 text-warning",
      DELETE: "border-danger/25 bg-danger/10 text-danger",
      STOCK_MOVEMENT: "border-primary/25 bg-primary/10 text-primary-text",
      ROLE_CHANGE: "border-accent/25 bg-accent/10 text-accent",
      BLOCK: "border-danger/25 bg-danger/10 text-danger",
      UNBLOCK: "border-success/25 bg-success/10 text-success",
      USER_REMOVAL: "border-danger/25 bg-danger/10 text-danger",
      LOGIN: "border-line bg-surface-muted text-ink-secondary",
      LOGIN_REQUEST: "border-primary/25 bg-primary/10 text-primary-text",
      ACCESS_APPROVED: "border-success/25 bg-success/10 text-success",
      ACCESS_REJECTED: "border-danger/25 bg-danger/10 text-danger",
      EXPORT: "border-accent/25 bg-accent/10 text-accent",
      RESET: "border-danger/25 bg-danger/10 text-danger",
    };
    const isExpanded = expandedLogId === log.id;
    const itemTargetExists = existingTargets.has(`Item:${log.entityId}`);
    const userTargetExists = existingTargets.has(`User:${log.entityId}`);

    return (
      <article
        key={log.id}
        className={`relative border border-line bg-surface-muted/40 hover:bg-surface-muted/70 motion-fast ${
          compact ? "rounded-xl p-3.5" : "rounded-2xl p-4"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                actionTones[log.action] || "border-line bg-surface text-ink-secondary"
              }`}
            >
              {log.action.replace(/_/g, " ")}
            </span>
            <h3 className="mt-2 text-xs font-semibold text-ink">{log.entity}</h3>
          </div>
          <time className="shrink-0 text-right text-[11px] text-ink-muted tabular-nums">
            {new Date(log.createdAt).toLocaleString("pt-BR")}
          </time>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{log.details}</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-2.5 text-[11px] text-ink-muted">
          <span className="font-medium text-ink-secondary">{log.userName || "Usuário desconhecido"}</span>
          <span>·</span>
          <span>{log.userRole || "—"}</span>
          {log.entityId && <span className="ml-auto font-mono text-ink-muted">{log.entityId}</span>}
        </div>

        {(itemTargetExists || userTargetExists) && (
          <div className="mt-2 flex gap-4">
            {itemTargetExists && (
              <Link
                to={`/items/${encodeURIComponent(log.entityId)}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
              >
                Abrir item <ExternalLink className="h-3 w-3" />
              </Link>
            )}
            {userTargetExists && (
              <Link
                to={`/admin/users?uid=${encodeURIComponent(log.entityId)}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
              >
                Abrir usuário <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </div>
        )}

        {!!log.changes?.length && (
          <div className="mt-2.5">
            <button
              type="button"
              className="text-xs font-medium text-primary-text hover:underline underline-offset-2"
              aria-expanded={isExpanded}
              onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
            >
              {isExpanded ? "Ocultar alterações" : `Ver ${log.changes.length} alterações`}
            </button>
            {isExpanded && (
              <ul className="mt-2 space-y-1 rounded-xl bg-surface border border-line p-3 text-xs">
                {log.changes.map((change, changeIndex) => (
                  <li key={`${log.id}-${change.field}-${changeIndex}`} className="text-ink-secondary">
                    <strong className="text-ink">{change.field}</strong>: {change.before || "—"} →{" "}
                    {change.after || "—"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </article>
    );
  };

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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          {
            label: "Ações hoje",
            value: summary?.actionsToday ?? "—",
            icon: CalendarDays,
            color: "text-primary-text bg-primary/10",
          },
          {
            label: "Usuários ativos",
            value: summary?.activeUsers ?? "—",
            icon: Users,
            color: "text-success bg-success/10",
          },
          {
            label: "Exclusões",
            value: summary?.deletions ?? "—",
            icon: Trash2,
            color: "text-danger bg-danger/10",
          },
        ].map((metric) => (
          <div
            key={metric.label}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface-muted/50 p-3.5"
          >
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${metric.color}`}>
              <metric.icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-ink-muted">{metric.label}</p>
              <p className="font-display text-base font-bold text-ink tabular-nums">{metric.value}</p>
            </div>
          </div>
        ))}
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
          icon={<Filter className="w-5 h-5" />}
          title="Nenhum registro de auditoria encontrado"
          description="Ajuste o período ou os filtros selecionados."
        />
      ) : (
        <DeviceSwitch
          mobile={
            <div className="max-h-[55vh] space-y-2.5 overflow-y-auto pr-1">
              {searchFilteredLogs.map((log) => renderLogCard(log, true))}
            </div>
          }
          desktop={
            <div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">
              {searchFilteredLogs.map((log) => renderLogCard(log, false))}
            </div>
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

      <AnimatePresence>
        {isFilterSheetOpen && (
          <motion.div
            className="fixed inset-0 z-[60] flex items-end bg-slate-950/60 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsFilterSheetOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Filtros da auditoria"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-ih-lg"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-ink">Filtrar auditoria</h3>
                <button
                  type="button"
                  aria-label="Fechar filtros"
                  onClick={() => setIsFilterSheetOpen(false)}
                  className="rounded-xl p-2 text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterControls}
              <Button className="mt-4 w-full" onClick={() => setIsFilterSheetOpen(false)}>
                Aplicar filtros
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {dialog}
    </Card>
  );
};
