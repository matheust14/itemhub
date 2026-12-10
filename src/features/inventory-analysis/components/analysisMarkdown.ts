import type { AiStockAnalysis } from "../types.js";

const riskLabels: Record<AiStockAnalysis["nivelRisco"], string> = {
  baixo: "Baixo",
  medio: "Médio",
  alto: "Alto",
  critico: "Crítico",
};

function tableCell(value: string): string {
  return value.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
}

function bulletList(items: string[]): string {
  return items.map((item) => `- ${item}`).join("\n");
}

/** Converte a análise estruturada da API em Markdown para exibição no chat. */
export function analysisToMarkdown(analysis: AiStockAnalysis): string {
  const sections: string[] = [];

  sections.push(`## Resumo geral\n\n${analysis.resumoGeral}`);
  sections.push(`**Nível de risco:** ${riskLabels[analysis.nivelRisco]}`);

  if (analysis.alertasPrioritarios.length > 0) {
    const rows = analysis.alertasPrioritarios.map(
      (alert) =>
        `| ${tableCell(alert.publicacao)} | ${tableCell(alert.situacao)} | ${tableCell(alert.motivo)} | ${tableCell(alert.acaoSugerida)} |`
    );
    sections.push(
      `### Alertas prioritários\n\n| Publicação | Situação | Motivo | Ação sugerida |\n| --- | --- | --- | --- |\n${rows.join("\n")}`
    );
  }

  if (analysis.sugestoesReposicao.length > 0) {
    const rows = analysis.sugestoesReposicao.map(
      (suggestion) =>
        `| ${tableCell(suggestion.publicacao)} | ${suggestion.quantidadeSugerida} | ${tableCell(suggestion.justificativa)} |`
    );
    sections.push(
      `### Sugestões de reposição\n\n| Publicação | Qtd. sugerida | Justificativa |\n| --- | --- | --- |\n${rows.join("\n")}`
    );
  }

  if (analysis.padroesIdentificados.length > 0) {
    sections.push(`### Padrões identificados\n\n${bulletList(analysis.padroesIdentificados)}`);
  }

  if (analysis.riscos.length > 0) {
    sections.push(`### Riscos\n\n${bulletList(analysis.riscos)}`);
  }

  if (analysis.recomendacoes.length > 0) {
    sections.push(`### Recomendações\n\n${bulletList(analysis.recomendacoes)}`);
  }

  return sections.join("\n\n");
}
