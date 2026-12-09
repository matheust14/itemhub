import type jsPDF from "jspdf";

import { designTokens, type RgbTuple } from "../../theme/tokens.js";
import { renderBrandLogo } from "./brand.js";

export const PDF = designTokens.pdf;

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
export function safeText(value: unknown, fallback = "—"): string {
  if (value === null || value === undefined) return fallback;
  const raw = String(value).trim();
  if (!raw || raw === "undefined" || raw === "null" || raw === "NaN") return fallback;
  return sanitizePdfText(raw);
}

export function formatDateTime(value: unknown): string {
  if (!value) return "—";
  const date = value instanceof Date ? value : new Date(String(value));
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("pt-BR");
}

export function formatQuantity(value: unknown): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return "0";
  return num.toLocaleString("pt-BR");
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(0, maxLength - 3))}...`;
}

/** Insere quebras suaves em tokens longos sem espaços (ex.: IDs compostos) para não estourar colunas. */
export function breakLongTokens(text: string, chunkSize = 24): string {
  return text.replace(new RegExp(`([^\\s]{${chunkSize}})`, "g"), "$1 ");
}

/**
 * Gera PNG transparente em alta resolução a partir do SVG oficial da marca em memória
 * (zero requisições externas, zero CORS na Vercel). Em caso de falha, retorna null
 * para acionar o fallback vetorial/textual.
 */
export function drawDocumentHeader(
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
  doc.text(safeText(`Controle de Publicações · ${designTokens.brand.organization}`), margin + 14, 17.5);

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

export function drawSummaryStrip(doc: jsPDF, startY: number, kpis: SummaryKpi[]): number {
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

export function drawContinuationChrome(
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
