import type jsPDF from "jspdf";

import { designTokens } from "../../theme/tokens.js";

const PDF = designTokens.pdf;

/**
 * Renders the brand SVG in memory so PDF generation needs no external request or CORS setup.
 * Returns null on failure to use the vector/text fallback.
 */
export async function loadBrandLogoPng(): Promise<string | null> {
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

export function renderBrandLogo(
  doc: jsPDF,
  logoPng: string | null,
  x: number,
  y: number,
  size: number
): void {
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
