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

/** Garante que campos vazios, null ou undefined nunca apareçam literalmente no PDF. */
function safeText(value: unknown, fallback = "—"): string {
  if (value === null || value === undefined) return fallback;
  const raw = String(value).trim();
  if (!raw || raw === "undefined" || raw === "null" || raw === "NaN") return fallback;
  return sanitizePdfText(raw);
}

function formatDateTime(value: unknown): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR");
}

function formatQuantity(value: unknown): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("pt-BR");
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 3))}...`;
}

/** Insere quebras suaves em tokens longos sem espaços (ex.: IDs compostos) para não estourar colunas. */
function breakLongTokens(text: string, chunkSize = 24): string {
  return text.replace(new RegExp(`([^\\s]{${chunkSize}})`, "g"), "$1 ");
}

/**
 * Gera PNG transparente em alta resolução a partir do SVG oficial da marca em memória
 * (zero requisições externas, zero CORS na Vercel). Em caso de falha, retorna null
 * para acionar o fallback vetorial/textual.
 */
async function loadBrandLogoPng(): Promise<string | null> {
  if (typeof document === "undefined" || typeof Image === "undefined") return null;

  const { markTop, markLeft, markRight, markCheck } = designTokens.brand;
  const svgMarkup = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="20 20 68 68" width="256" height="256">
      <path d="M54 28L78 42L54 56L30 42Z" fill="${markTop}"/>
      <path d="M30 42L54 56V84L30 70V42Z" fill="${markLeft}"/>
      <path d="M78 42L54 56V84L78 70V42Z" fill="${markRight}"/>
      <path d="M60 65L66 71L76 57L74 55L66 67L62 63L60 65Z" fill="${markCheck}"/>
    </svg>
  `.trim();

  const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      const timer = window.setTimeout(() => reject(new Error("Timeout ao carregar logo")), 1500);
      image.onload = () => {
        window.clearTimeout(timer);
        resolve(image);
      };
      image.onerror = () => {
        window.clearTimeout(timer);
        reject(new Error("Falha ao decodificar logo SVG"));
      };
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function drawVectorBrandMark(doc: jsPDF, x: number, y: number, size: number): void {
  const s = size;
  const c = PDF.colors;

  try {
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
    doc.setLineWidth(Math.max(0.3, size * 0.05));
    doc.line(x + s * 0.58, y + s * 0.67, x + s * 0.68, y + s * 0.76);
    doc.line(x + s * 0.68, y + s * 0.76, x + s * 0.84, y + s * 0.54);
  } catch {
    // Fallback textual estilizado se desenho vetorial não estiver disponível
    doc.setFillColor(...c.primary);
    doc.roundedRect(x, y, size, size, 1.5, 1.5, "F");
    doc.setFont(PDF.fontFamily, "bold");
    doc.setFontSize(Math.max(6, size * 0.8));
    doc.setTextColor(255, 255, 255);
    doc.text("IH", x + size / 2, y + size * 0.66, { align: "center" });
  }
}

function renderBrandLogo(doc: jsPDF, logoPng: string | null, x: number, y: number, size: number): void {
  if (logoPng) {
    try {
      doc.addImage(logoPng, "PNG", x, y, size, size, "itemhub-logo", "FAST");
      return;
    } catch {
      // Fallback para desenho vetorial/texto se addImage falhar
    }
  }
  drawVectorBrandMark(doc, x, y, size);
}

function drawDocumentHeader(
  doc: jsPDF,
  logoPng: string | null,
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

  // Faixa superior discreta da marca
  doc.setFillColor(...c.primary);
  doc.rect(0, 0, pageWidth, 1.8, "F");

  // Logo completa + Identificação do sistema
  renderBrandLogo(doc, logoPng, margin, 8.5, 11);

  doc.setFont(PDF.fontFamily, "bold");
  doc.setFontSize(11);
  doc.setTextColor(...c.ink);
  doc.text("ITEMHUB", margin + 14, 12.8);

  doc.setFont(PDF.fontFamily, "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...c.inkMuted);
  doc.text(
    safeText(`Controle de Publicações · ${designTokens.brand.organization}`),
    margin + 14,
    17.5
  );

  // Metadados à direita (com truncamento seguro)
  const dateStr = params.now.toLocaleDateString("pt-BR");
  const timeStr = params.now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const authorLabel = truncateText(safeText(params.generatedBy, "Usuário autenticado"), 42);

  doc.setFont(PDF.fontFamily, "normal");
  doc.setFontSize(8);
  doc.setTextColor(...c.inkSecondary);
  doc.text(`Emitido em ${dateStr} às ${timeStr}`, pageWidth - margin, 12.5, { align: "right" });

  doc.setTextColor(...c.inkMuted);
  doc.text(`Gerado por: ${authorLabel}`, pageWidth - margin, 17, { align: "right" });

  // Divisor sutil abaixo do cabeçalho institucional
  doc.setDrawColor(...c.border);
  doc.setLineWidth(0.25);
  doc.line(margin, 23, pageWidth - margin, 23);

  // Título editorial do documento
  doc.setFont(PDF.fontFamily, "bold");
  doc.setFontSize(15.5);
  doc.setTextColor(...c.ink);
  doc.text(safeText(params.title), margin, 31);

  doc.setFont(PDF.fontFamily, "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...c.inkSecondary);
  const maxSubtitleWidth = pageWidth - margin * 2;
  const rawSubtitle = params.scopeNote
    ? `${safeText(params.subtitle)} · ${truncateText(safeText(params.scopeNote), 75)}`
    : safeText(params.subtitle);
  doc.text(rawSubtitle, margin, 36.2, { maxWidth: maxSubtitleWidth });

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
  const cardHeight = 16.5;

  kpis.forEach((kpi, index) => {
    const x = margin + index * (cardWidth + gap);
    doc.setFillColor(...c.surfaceMuted);
    doc.setDrawColor(...c.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, startY, cardWidth, cardHeight, 2, 2, "FD");

    doc.setFont(PDF.fontFamily, "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(...c.inkMuted);
    doc.text(safeText(kpi.label.toUpperCase()), x + 3.5, startY + 5.2);

    const valueColor: RgbTuple =
      kpi.tone === "success"
        ? c.successText
        : kpi.tone === "warning"
          ? c.warningText
          : kpi.tone === "danger"
            ? c.dangerText
            : c.ink;

    doc.setFont(PDF.fontFamily, "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...valueColor);
    doc.text(safeText(kpi.value), x + 3.5, startY + 12.6);
  });

  return startY + cardHeight + 6.5;
}

function drawContinuationChrome(
  doc: jsPDF,
  logoPng: string | null,
  documentTitle: string,
  now: Date
): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = PDF.marginMm;
  const c = PDF.colors;
  const dateStr = now.toLocaleDateString("pt-BR");

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    // Mini-cabeçalho nas páginas seguintes (versão reduzida da logo + título)
    if (page > 1) {
      doc.setFillColor(...c.primary);
      doc.rect(0, 0, pageWidth, 1.2, "F");

      renderBrandLogo(doc, logoPng, margin, 5.5, 5.5);

      doc.setFont(PDF.fontFamily, "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...c.ink);
      doc.text(safeText(`ITEMHUB · ${documentTitle}`), margin + 7.5, 9.3);

      doc.setFont(PDF.fontFamily, "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(...c.inkMuted);
      doc.text(`Emitido em ${dateStr}`, pageWidth - margin, 9.3, { align: "right" });

      doc.setDrawColor(...c.border);
      doc.setLineWidth(0.2);
      doc.line(margin, 13, pageWidth - margin, 13);
    }

    // Rodapé discreto em todas as páginas com miniatura da logo + Página X de Y
    const footerY = pageHeight - 9.5;
    doc.setDrawColor(...c.border);
    doc.setLineWidth(0.2);
    doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4);

    renderBrandLogo(doc, logoPng, margin, footerY - 3.1, 3.6);

    doc.setFont(PDF.fontFamily, "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(...c.inkMuted);
    doc.text(safeText(`ItemHub · ${documentTitle}`), margin + 5.2, footerY);

    doc.text(`Página ${page} de ${totalPages}`, pageWidth - margin, footerY, {
      align: "right",
    });
  }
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
