import type jsPDF from "jspdf";
import { designTokens, type RgbTuple } from "../theme/tokens.js";
import type { AuditLog, Item } from "../services/api.js";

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

const PDF = designTokens.pdf;

/** Normaliza caracteres fora da tabela WinAnsi para evitar glifos corrompidos no PDF. */
function sanitizePdfText(value: string): string {
  return value
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/−/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x20-\xFF\n\r\t]/g, " ");
}

function drawBrandMark(doc: jsPDF, x: number, y: number, size: number): void {
  const s = size;
  const c = PDF.colors;

  doc.setFillColor(...c.brandTop);
  doc.path(
    [
      { op: "m", c: [x + s * 0.5, y + s * 0.08] },
      { op: "l", c: [x + s * 0.92, y + s * 0.32] },
      { op: "l", c: [x + s * 0.5, y + s * 0.56] },
      { op: "l", c: [x + s * 0.08, y + s * 0.32] },
      { op: "h" },
    ],
    "F"
  );

  doc.setFillColor(...c.brandLeft);
  doc.path(
    [
      { op: "m", c: [x + s * 0.08, y + s * 0.32] },
      { op: "l", c: [x + s * 0.5, y + s * 0.56] },
      { op: "l", c: [x + s * 0.5, y + s * 0.96] },
      { op: "l", c: [x + s * 0.08, y + s * 0.72] },
      { op: "h" },
    ],
    "F"
  );

  doc.setFillColor(...c.brandRight);
  doc.path(
    [
      { op: "m", c: [x + s * 0.92, y + s * 0.32] },
      { op: "l", c: [x + s * 0.5, y + s * 0.56] },
      { op: "l", c: [x + s * 0.5, y + s * 0.96] },
      { op: "l", c: [x + s * 0.92, y + s * 0.72] },
      { op: "h" },
    ],
    "F"
  );

  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(0.55);
  doc.line(x + s * 0.58, y + s * 0.67, x + s * 0.68, y + s * 0.76);
  doc.line(x + s * 0.68, y + s * 0.76, x + s * 0.84, y + s * 0.54);
}

function drawDocumentHeader(
  doc: jsPDF,
  params: {
    title: string;
    subtitle: string;
    generatedBy: string;
    now: Date;
    scopeNote?: string;
  }
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = PDF.marginMm;
  const c = PDF.colors;

  // Faixa superior discreta de marca
  doc.setFillColor(...c.primary);
  doc.rect(0, 0, pageWidth, 1.8, "F");

  // Marca + Nome do Sistema
  drawBrandMark(doc, margin, 9, 10.5);

  doc.setFont(PDF.fontFamily, "bold");
  doc.setFontSize(11);
  doc.setTextColor(...c.ink);
  doc.text(designTokens.brand.name.toUpperCase(), margin + 13.5, 13.5);

  doc.setFont(PDF.fontFamily, "normal");
  doc.setFontSize(8);
  doc.setTextColor(...c.inkMuted);
  doc.text(sanitizePdfText(designTokens.brand.organization), margin + 13.5, 18);

  // Metadados à direita
  const dateStr = params.now.toLocaleDateString("pt-BR");
  const timeStr = params.now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  doc.setFont(PDF.fontFamily, "normal");
  doc.setFontSize(8);
  doc.setTextColor(...c.inkSecondary);
  doc.text(`Emitido em ${dateStr} às ${timeStr}`, pageWidth - margin, 13, { align: "right" });

  doc.setTextColor(...c.inkMuted);
  doc.text(sanitizePdfText(`Gerado por: ${params.generatedBy}`), pageWidth - margin, 17.5, { align: "right" });

  // Divisor sutil abaixo da barra de marca
  doc.setDrawColor(...c.border);
  doc.setLineWidth(0.25);
  doc.line(margin, 23, pageWidth - margin, 23);

  // Título editorial do documento
  doc.setFont(PDF.fontFamily, "bold");
  doc.setFontSize(16);
  doc.setTextColor(...c.ink);
  doc.text(sanitizePdfText(params.title), margin, 31.5);

  doc.setFont(PDF.fontFamily, "normal");
  doc.setFontSize(9);
  doc.setTextColor(...c.inkSecondary);
  const subtitleLine = params.scopeNote ? `${params.subtitle}  ·  ${params.scopeNote}` : params.subtitle;
  doc.text(sanitizePdfText(subtitleLine), margin, 36.5);

  return 42;
}

interface SummaryKpi {
  label: string;
  value: string;
  tone?: "default" | "success" | "warning" | "danger";
}

function drawSummaryStrip(doc: jsPDF, startY: number, kpis: SummaryKpi[]): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = PDF.marginMm;
  const c = PDF.colors;
  const gap = 4;
  const usableWidth = pageWidth - margin * 2;
  const cardWidth = (usableWidth - gap * (kpis.length - 1)) / kpis.length;
  const cardHeight = 17;

  kpis.forEach((kpi, index) => {
    const x = margin + index * (cardWidth + gap);
    doc.setFillColor(...c.surfaceMuted);
    doc.setDrawColor(...c.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, "FD");

    doc.setFont(PDF.fontFamily, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...c.inkMuted);
    doc.text(sanitizePdfText(kpi.label.toUpperCase()), x + 3.5, startY + 5.5);

    const valueColor: RgbTuple =
      kpi.tone === "success"
        ? c.successText
        : kpi.tone === "warning"
          ? c.warningText
          : kpi.tone === "danger"
            ? c.dangerText
            : c.ink;

    doc.setFont(PDF.fontFamily, "bold");
    doc.setFontSize(12);
    doc.setTextColor(...valueColor);
    doc.text(sanitizePdfText(kpi.value), x + 3.5, startY + 13);
  });

  return startY + cardHeight + 7;
}

function drawDocumentFooters(doc: jsPDF, documentTitle: string): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = PDF.marginMm;
  const c = PDF.colors;

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    if (page > 1) {
      doc.setFillColor(...c.primary);
      doc.rect(0, 0, pageWidth, 1.2, "F");
    }

    const footerY = pageHeight - 10;
    doc.setDrawColor(...c.border);
    doc.setLineWidth(0.2);
    doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4);

    doc.setFont(PDF.fontFamily, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...c.inkMuted);
    doc.text(
      sanitizePdfText(`${designTokens.brand.name} · ${documentTitle}`),
      margin,
      footerY
    );
    doc.text(`Página ${page} de ${totalPages}`, pageWidth - margin, footerY, {
      align: "right",
    });
  }
}

export async function generateInventoryPdf(options: InventoryPdfOptions): Promise<{
  blob: Blob;
  fileName: string;
  doc: jsPDF;
}> {
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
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
  const totalUnits = options.items.reduce((sum, item) => sum + (item.quantity || 0), 0);
  const lowStockCount = options.items.filter((item) => item.status === "ESTOQUE_BAIXO").length;
  const outOfStockCount = options.items.filter((item) => item.status === "INDISPONIVEL").length;

  let y = drawDocumentHeader(doc, {
    title: "Inventário de Publicações",
    subtitle: "Relatório consolidado de estoque físico e situação do acervo",
    generatedBy: options.generatedBy,
    now,
    scopeNote: options.searchFilter ? `Filtro: "${options.searchFilter}"` : undefined,
  });

  y = drawSummaryStrip(doc, y, [
    { label: "Total de títulos", value: totalTitles.toLocaleString("pt-BR") },
    { label: "Volume físico", value: `${totalUnits.toLocaleString("pt-BR")} un` },
    {
      label: "Estoque baixo",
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
    ESTOQUE_BAIXO: "Estoque baixo",
    INDISPONIVEL: "Indisponível",
    INATIVO: "Inativo",
  };

  const tableBody = options.items.map((item) => [
    sanitizePdfText(item.code),
    sanitizePdfText(item.name),
    sanitizePdfText(options.resolveLocationName(item)),
    item.quantity.toLocaleString("pt-BR"),
    sanitizePdfText(statusLabels[item.status] || item.status.replace(/_/g, " ")),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { top: 14, left: margin, right: margin, bottom: 18 },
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

  drawDocumentFooters(doc, "Inventário de Publicações");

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
  const [{ default: JsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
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

  let y = drawDocumentHeader(doc, {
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

  const tableBody = options.logs.map((log) => [
    new Date(log.createdAt).toLocaleString("pt-BR"),
    sanitizePdfText(log.userName || "Usuário desconhecido"),
    sanitizePdfText(log.userRole || "-"),
    sanitizePdfText(log.action.replace(/_/g, " ")),
    sanitizePdfText(`${log.entity}${log.entityId ? ` (${log.entityId})` : ""}`),
    sanitizePdfText(
      `${log.details}${
        log.changes?.length
          ? ` | ${log.changes.map((ch) => `${ch.field}: ${ch.before || "-"} -> ${ch.after || "-"}`).join("; ")}`
          : ""
      }`
    ),
  ]);

  autoTable(doc, {
    startY: y,
    margin: { top: 14, left: margin, right: margin, bottom: 18 },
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
      4: { cellWidth: 38, textColor: c.inkSecondary },
      5: { cellWidth: "auto" },
    },
  });

  drawDocumentFooters(doc, "Trilha de Auditoria");

  const fileName = `itemhub_auditoria_${now.toISOString().slice(0, 10)}.pdf`;
  return { fileName, doc };
}
