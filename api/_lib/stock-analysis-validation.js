const RISK_LEVELS = new Set(["baixo", "medio", "alto", "critico"]);

function boundedText(value, maxLength) {
  if (typeof value !== "string") throw new Error("invalid_ai_response");
  const text = value.trim();
  if (!text || text.length > maxLength) throw new Error("invalid_ai_response");
  return text;
}

function textList(value, maxItems = 12) {
  if (!Array.isArray(value) || value.length > maxItems) throw new Error("invalid_ai_response");
  return value.map((entry) => boundedText(entry, 500));
}

export function parseStockAnalysisResponse(responseText) {
  const jsonText = responseText
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let value;
  try {
    value = JSON.parse(jsonText);
  } catch {
    throw new Error("invalid_ai_response");
  }

  const allowedKeys = [
    "resumoGeral",
    "nivelRisco",
    "alertasPrioritarios",
    "sugestoesReposicao",
    "padroesIdentificados",
    "riscos",
    "recomendacoes",
  ];
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((key) => !allowedKeys.includes(key)) ||
    !RISK_LEVELS.has(value.nivelRisco)
  ) {
    throw new Error("invalid_ai_response");
  }

  if (!Array.isArray(value.alertasPrioritarios) || value.alertasPrioritarios.length > 12) {
    throw new Error("invalid_ai_response");
  }
  const alertasPrioritarios = value.alertasPrioritarios.map((alerta) => {
    if (!alerta || typeof alerta !== "object" || Array.isArray(alerta)) {
      throw new Error("invalid_ai_response");
    }
    return {
      publicacao: boundedText(alerta.publicacao, 160),
      situacao: boundedText(alerta.situacao, 80),
      motivo: boundedText(alerta.motivo, 500),
      acaoSugerida: boundedText(alerta.acaoSugerida, 500),
    };
  });

  if (!Array.isArray(value.sugestoesReposicao) || value.sugestoesReposicao.length > 12) {
    throw new Error("invalid_ai_response");
  }
  const sugestoesReposicao = value.sugestoesReposicao.map((sugestao) => {
    if (
      !sugestao ||
      typeof sugestao !== "object" ||
      Array.isArray(sugestao) ||
      !Number.isSafeInteger(sugestao.quantidadeSugerida) ||
      sugestao.quantidadeSugerida < 0
    ) {
      throw new Error("invalid_ai_response");
    }
    return {
      publicacao: boundedText(sugestao.publicacao, 160),
      quantidadeSugerida: sugestao.quantidadeSugerida,
      justificativa: boundedText(sugestao.justificativa, 500),
    };
  });

  return {
    resumoGeral: boundedText(value.resumoGeral, 1_500),
    nivelRisco: value.nivelRisco,
    alertasPrioritarios,
    sugestoesReposicao,
    padroesIdentificados: textList(value.padroesIdentificados),
    riscos: textList(value.riscos),
    recomendacoes: textList(value.recomendacoes),
  };
}
