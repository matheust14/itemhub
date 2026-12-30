import type jsPDF from "jspdf";

import type { AuditLog, Item } from "@/shared/types";

import { loadBrandLogoPng } from "./pdf/brand.js";
import {
  breakLongTokens,
  drawContinuationChrome,
  drawDocumentHeader,
  drawSummaryStrip,
  formatDateTime,
  formatQuantity,
  PDF,
  safeText,
} from "./pdf/layout.js";

export interface InventoryPdfOptions {
  items: Item[];
  resolveLocationName: (item: Item) => string;
  generatedBy: string;
  searchFilter?: string;
}

export interface AuditPdfOptions {
  logs: AuditLog[];
  generatedBy: string;
  filterSummary?: string;
}

export async function saveOrSharePdf(params: {
  doc: jsPDF;
  fileName: string;
  shareTitle: string;
  isCompact: boolean;
}): Promise<void> {
  const { doc, fileName, shareTitle, isCompact } = params;
  const blob = doc.output("blob");
  const pdfFile = new File([blob], fileName, { type: "application/pdf" });

  if (isCompact && typeof navigator.canShare === "function" && navigator.canShare({ files: [pdfFile] })) {
    try {
      await navigator.share({ title: shareTitle, files: [pdfFile] });
      return;
    } catch (shareError) {
      if ((shareError as DOMException).name === "AbortError") return;
    }
  }
  doc.save(fileName);
}

export async function generateInventoryPdf(options: InventoryPdfOptions): Promise<{
  blob: Blob;
  fileName: string;
  doc: jsPDF;
}> {
  const [{ default: JsPDF }, { default: autoTable }, logoPng] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    loadBrandLogoPng(),
  ]);

  const doc = new JsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
    putOnlyUsedFonts: true,
  });

  const now = new Date();
  const c = PDF.colors;
  const margin = PDF.marginMm;

  const totalTitles = options.items.length;
  const totalUnits = options.items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0);
  const lowStockCount = options.items.filter((item) => item.status === "ESTOQUE_BAIXO").length;
  const outOfStockCount = options.items.filter((item) => item.status === "INDISPONIVEL").length;

  let y = drawDocumentHeader(doc, logoPng, {
    title: "Inventário de Publicações",
    subtitle: "Relatório consolidado das publicações e das quantidades em estoque",
    generatedBy: options.generatedBy,
    now,
    scopeNote: options.searchFilter ? `Filtro: "${options.searchFilter}"` : undefined,
  });

  y = drawSummaryStrip(doc, y, [
    { label: "Total de títulos", value: totalTitles.toLocaleString("pt-BR") },
    { label: "Volume físico", value: `${totalUnits.toLocaleString("pt-BR")} un` },
    {
      label: "Abaixo do mínimo",
      value: lowStockCount.toLocaleString("pt-BR"),
      tone: lowStockCount > 0 ? "warning" : "default",
    },
    {
      label: "Esgotados",
      value: outOfStockCount.toLocaleString("pt-BR"),
      tone: outOfStockCount > 0 ? "danger" : "default",
    },
  ]);

  const statusLabels: Record<string, string> = {
    DISPONIVEL: "Disponível",
    ESTOQUE_BAIXO: "Abaixo do mínimo",
    INDISPONIVEL: "Indisponível",
    INATIVO: "Inativo",
  };

  const tableBody = options.items.map((item) => [
    breakLongTokens(safeText(item.code), 16),
    safeText(item.name),
    safeText(options.resolveLocationName(item)),
    formatQuantity(item.quantity),
    safeText(statusLabels[item.status] || (item.status ? item.status.replace(/_/g, " ") : "—")),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { top: 18, left: margin, right: margin, bottom: 18 },
    head: [["Símbolo", "Publicação", "Estante / Local", "Quantidade", "Situação"]],
    body: tableBody,
    theme: "plain",
    showHead: "everyPage",
    rowPageBreak: "avoid",
    styles: {
      font: PDF.fontFamily,
      fontSize: 8.5,
      cellPadding: { top: 3.2, right: 3.5, bottom: 3.2, left: 3.5 },
      textColor: c.ink,
      lineColor: c.border,
      lineWidth: { bottom: 0.2 },
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: c.surfaceHeader,
      textColor: c.inkSecondary,
      fontSize: 7.5,
      fontStyle: "bold",
      lineColor: c.borderStrong,
      lineWidth: { top: 0.25, bottom: 0.35 },
      cellPadding: { top: 3.2, right: 3.5, bottom: 3.2, left: 3.5 },
    },
    alternateRowStyles: {
      fillColor: [252, 253, 254],
    },
    columnStyles: {
      0: { cellWidth: 26, fontStyle: "bold", textColor: c.primary, halign: "left" },
      1: { cellWidth: "auto", halign: "left" },
      2: { cellWidth: 38, textColor: c.inkSecondary, halign: "left" },
      3: { cellWidth: 24, fontStyle: "bold", halign: "right" },
      4: { cellWidth: 30, halign: "left" },
    },
    didParseCell: (data) => {
      if (data.section === "head" && data.column.index === 3) {
        data.cell.styles.halign = "right";
      }
      if (data.section === "body" && data.column.index === 4) {
        const rawStatus = options.items[data.row.index]?.status;
        if (rawStatus === "DISPONIVEL") {
          data.cell.styles.textColor = c.successText;
          data.cell.styles.fontStyle = "bold";
        } else if (rawStatus === "ESTOQUE_BAIXO") {
          data.cell.styles.textColor = c.warningText;
          data.cell.styles.fontStyle = "bold";
        } else if (rawStatus === "INDISPONIVEL") {
          data.cell.styles.textColor = c.dangerText;
          data.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  drawContinuationChrome(doc, logoPng, "Inventário de Publicações", now);

  const fileName = `ITEMHUB-Relatorio-${now.toISOString().split("T")[0]}.pdf`;
  return {
    blob: doc.output("blob"),
    fileName,
    doc,
  };
}

export async function generateAuditPdf(options: AuditPdfOptions): Promise<{
  fileName: string;
  doc: jsPDF;
}> {
  const [{ default: JsPDF }, { default: autoTable }, logoPng] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    loadBrandLogoPng(),
  ]);

  const doc = new JsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
    compress: true,
    putOnlyUsedFonts: true,
  });

  const now = new Date();
  const c = PDF.colors;
  const margin = PDF.marginMm;

  const uniqueUsers = new Set(options.logs.map((l) => l.userId || l.userName).filter(Boolean)).size;
  const deletionsCount = options.logs.filter((l) =>
    ["DELETE", "USER_REMOVAL", "RESET"].includes(l.action)
  ).length;

  let y = drawDocumentHeader(doc, logoPng, {
    title: "Trilha de Auditoria",
    subtitle: "Registro cronológico de operações e governança do sistema",
    generatedBy: options.generatedBy,
    now,
    scopeNote: options.filterSummary,
  });

  y = drawSummaryStrip(doc, y, [
    { label: "Registros exportados", value: options.logs.length.toLocaleString("pt-BR") },
    { label: "Usuários distintos", value: uniqueUsers.toLocaleString("pt-BR") },
    {
      label: "Exclusões / remoções",
      value: deletionsCount.toLocaleString("pt-BR"),
      tone: deletionsCount > 0 ? "danger" : "default",
    },
  ]);

  const tableBody = options.logs.map((log) => {
    const entityName = safeText(log.entity);
    const entityId = safeText(log.entityId, "");
    const entityText = entityId ? `${entityName} (${breakLongTokens(entityId, 18)})` : entityName;
    const baseDetails = safeText(log.details);
    const changesText = log.changes?.length
      ? ` | ${log.changes
          .map((ch) => `${safeText(ch.field)}: ${safeText(ch.before)} -> ${safeText(ch.after)}`)
          .join("; ")}`
      : "";

    return [
      formatDateTime(log.createdAt),
      safeText(log.userName, "Usuário desconhecido"),
      safeText(log.userRole),
      safeText(log.action ? log.action.replace(/_/g, " ") : "—"),
      entityText,
      breakLongTokens(`${baseDetails}${changesText}`, 45),
    ];
  });

  autoTable(doc, {
    startY: y,
    margin: { top: 18, left: margin, right: margin, bottom: 18 },
    head: [["Data / Hora", "Usuário", "Papel", "Ação", "Entidade", "Detalhes"]],
    body: tableBody,
    theme: "plain",
    showHead: "everyPage",
    rowPageBreak: "avoid",
    styles: {
      font: PDF.fontFamily,
      fontSize: 7.5,
      cellPadding: { top: 2.6, right: 2.8, bottom: 2.6, left: 2.8 },
      textColor: c.ink,
      lineColor: c.border,
      lineWidth: { bottom: 0.2 },
      overflow: "linebreak",
      valign: "top",
    },
    headStyles: {
      fillColor: c.surfaceHeader,
      textColor: c.inkSecondary,
      fontSize: 7.5,
      fontStyle: "bold",
      lineColor: c.borderStrong,
      lineWidth: { top: 0.25, bottom: 0.35 },
      cellPadding: { top: 3, right: 2.8, bottom: 3, left: 2.8 },
    },
    alternateRowStyles: {
      fillColor: [252, 253, 254],
    },
    columnStyles: {
      0: { cellWidth: 33, textColor: c.inkSecondary },
      1: { cellWidth: 36, fontStyle: "bold" },
      2: { cellWidth: 24, textColor: c.inkSecondary },
      3: { cellWidth: 32, fontStyle: "bold", textColor: c.primary },
      4: { cellWidth: 40, textColor: c.inkSecondary },
      5: { cellWidth: "auto" },
    },
  });

  drawContinuationChrome(doc, logoPng, "Trilha de Auditoria", now);

  const fileName = `itemhub_auditoria_${now.toISOString().slice(0, 10)}.pdf`;
  return { fileName, doc };
}
