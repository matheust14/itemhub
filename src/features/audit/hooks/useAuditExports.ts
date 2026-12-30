import { useCallback, useState } from "react";

import { generateAuditPdf, saveOrSharePdf } from "@/lib/pdfReport.js";
import { coreStore } from "@/services/api.js";
import { type AuditLogFilters, getAllAuditLogs } from "@/services/audit.js";
import type { ConfirmOptions, ToastItem } from "@/shared/components";

type Confirm = (options: ConfirmOptions) => Promise<boolean>;

import type { AuditPeriodFilter } from "../components/AuditLogFiltersPanel.js";

interface UseAuditExportsOptions {
  filters: AuditLogFilters;
  search: string;
  periodFilter: AuditPeriodFilter;
  actionFilter: string;
  entityFilter: string;
  generatedBy: string;
  isCompact: boolean;
  showToast: (message: string, type?: ToastItem["type"]) => void;
  onExported: () => void;
  confirm: Confirm;
}

export function useAuditExports({
  filters,
  search,
  periodFilter,
  actionFilter,
  entityFilter,
  generatedBy,
  isCompact,
  showToast,
  onExported,
  confirm,
}: UseAuditExportsOptions) {
  const [exporting, setExporting] = useState<"CSV" | "PDF" | null>(null);

  const exportLogs = useCallback(async () => {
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
  }, [filters, search]);

  const handleExportCSV = useCallback(async () => {
    const accepted = await confirm({
      title: "Exportar logs em CSV",
      description: "Um arquivo CSV com os registros do filtro atual será baixado no seu dispositivo.",
      confirmText: "Exportar CSV",
      variant: "primary",
    });
    if (!accepted) return;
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
      onExported();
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
  }, [confirm, exportLogs, onExported, showToast]);

  const handleExportPDF = useCallback(async () => {
    const accepted = await confirm({
      title: "Exportar logs em PDF",
      description: "Um arquivo PDF com os registros do filtro atual será gerado no seu dispositivo.",
      confirmText: "Exportar PDF",
      variant: "primary",
    });
    if (!accepted) return;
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
        generatedBy,
        filterSummary: activeFilters.length ? activeFilters.join(" · ") : undefined,
      });

      await saveOrSharePdf({
        doc,
        fileName,
        shareTitle: "Trilha de Auditoria",
        isCompact,
      });
      await coreStore.recordAuditEvent(
        "EXPORT",
        "AuditLog",
        `Exportou ${exportData.length} registros em PDF.`
      );
      onExported();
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
  }, [
    actionFilter,
    confirm,
    entityFilter,
    exportLogs,
    generatedBy,
    isCompact,
    onExported,
    periodFilter,
    search,
    showToast,
  ]);

  return { exporting, handleExportCSV, handleExportPDF };
}
