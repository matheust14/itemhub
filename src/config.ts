/**
 * Configurações globais de interface.
 *
 * AI_MODEL_FALLBACK_LABEL é exibido enquanto a API ainda não informou o modelo
 * real utilizado na última análise (campo `analiseModelo` do snapshot).
 */
export const AI_MODEL_FALLBACK_LABEL = "Gemini 3.5 Flash";

/** Rótulo exibido no chat de análise de IA (informativo, não clicável). */
export const AI_CHAT_MODEL_LABEL = "Gemini 3.5 Flash Lite";

/** Converte o identificador do modelo (ex.: "gemini-3.5-flash-lite") em nome amigável. */
export function formatAiModelName(modelId: string | null | undefined): string {
  if (!modelId) return AI_MODEL_FALLBACK_LABEL;
  const match = /^gemini-(.+)$/i.exec(modelId.trim());
  if (!match) return modelId;
  const parts = match[1].split("-").map((part) => {
    if (/^\d/.test(part)) return part;
    return part.charAt(0).toUpperCase() + part.slice(1);
  });
  return `Gemini ${parts.join(" ")}`;
}
