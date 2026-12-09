import { GoogleGenerativeAI } from "@google/generative-ai";

import { parseStockAnalysisResponse } from "./stock-analysis-validation.js";

const SYSTEM_INSTRUCTION =
  "Você é um analista de estoque de publicações. Com base APENAS nos dados fornecidos, faça uma análise objetiva em português do Brasil. Não invente números. Responda somente com JSON válido, sem texto extra.";
const DEFAULT_MODEL = "gemini-3.5-flash-lite";

function analysisPrompt(indicators, criticalPublications, retry) {
  const retryInstruction = retry
    ? "\nA resposta anterior não passou na validação. Gere novamente e respeite exatamente as chaves e tipos JSON solicitados."
    : "";
  return `Analise os indicadores determinísticos e as publicações críticas abaixo.
Inclua somente observações sustentadas pelos dados. Não recomende reposição para itens sem estoque mínimo maior que zero sem explicar a limitação.
Retorne exatamente este objeto JSON:
{
  "resumoGeral": "string",
  "nivelRisco": "baixo" | "medio" | "alto" | "critico",
  "alertasPrioritarios": [{"publicacao":"string","situacao":"string","motivo":"string","acaoSugerida":"string"}],
  "sugestoesReposicao": [{"publicacao":"string","quantidadeSugerida":0,"justificativa":"string"}],
  "padroesIdentificados": ["string"],
  "riscos": ["string"],
  "recomendacoes": ["string"]
}
Não exceda 12 itens em cada lista. O campo quantidadeSugerida deve ser um inteiro não negativo.
Dados:
${JSON.stringify({ indicadores: indicators, publicacoesCriticas: criticalPublications })}${retryInstruction}`;
}

export async function generateGeminiStockAnalysis({ indicators, criticalPublications, signal }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw Object.assign(new Error("gemini_not_configured"), { code: "gemini_not_configured" });

  const client = new GoogleGenerativeAI(apiKey);
  const configuredModel = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const modelNames = [...new Set([configuredModel, DEFAULT_MODEL])];

  for (const modelName of modelNames) {
    const model = client.getGenerativeModel({
      model: modelName,
      systemInstruction: SYSTEM_INSTRUCTION,
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 1_600,
        responseMimeType: "application/json",
      },
    });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const result = await model.generateContent(
          analysisPrompt(indicators, criticalPublications, attempt > 0),
          { signal }
        );
        return parseStockAnalysisResponse(result.response.text());
      } catch (error) {
        if (error.status === 404 && modelName !== DEFAULT_MODEL) break;
        if (error.message !== "invalid_ai_response" || attempt === 1) throw error;
      }
    }
  }
  throw Object.assign(new Error("invalid_ai_response"), { code: "invalid_ai_response" });
}
