import { AlertTriangle, BrainCircuit, CheckCircle2 } from "lucide-react";
import React from "react";

import { Button, Card } from "@/shared/components";

import type { AiStockAnalysis } from "../types.js";

const riskLabels = {
  baixo: "Baixo",
  medio: "Médio",
  alto: "Alto",
  critico: "Crítico",
};

const riskStyles = {
  baixo: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  medio: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  alto: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
  critico: "bg-red-500/10 text-red-700 dark:text-red-300",
};

interface InventoryAnalysisAiPanelProps {
  analysis: AiStockAnalysis | null;
  generatedAt: string | null;
  loading: boolean;
  error: string;
  onGenerate: (force?: boolean) => void;
}

export const InventoryAnalysisAiPanel: React.FC<InventoryAnalysisAiPanelProps> = ({
  analysis,
  generatedAt,
  loading,
  error,
  onGenerate,
}) => (
  <Card className="p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-5 w-5 text-brand" aria-hidden="true" />
          <h2 className="text-lg font-bold text-ink">Análise da IA</h2>
        </div>
        <p className="mt-1 text-sm text-ink-muted">
          A IA recebe somente indicadores e publicações críticas, não a base completa.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {analysis && (
          <Button variant="secondary" onClick={() => onGenerate(true)} disabled={loading}>
            Gerar nova análise
          </Button>
        )}
        {!analysis && (
          <Button onClick={() => onGenerate(false)} disabled={loading}>
            {loading ? "Gerando análise…" : "Gerar análise com IA"}
          </Button>
        )}
      </div>
    </div>

    {error && (
      <p role="alert" className="mt-4 rounded-xl bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
        {error}
      </p>
    )}
    {loading && (
      <p className="mt-4 flex items-center gap-2 text-sm text-ink-muted" aria-live="polite">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-brand border-r-transparent" />
        Consultando o Gemini…
      </p>
    )}
    {!analysis && !loading && !error && (
      <p className="mt-4 text-sm text-ink-muted">
        Gere uma análise para receber recomendações baseadas nas quantidades atuais de exemplares.
      </p>
    )}

    {analysis && (
      <div className="mt-5 space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${riskStyles[analysis.nivelRisco]}`}>
            Risco {riskLabels[analysis.nivelRisco]}
          </span>
          {generatedAt && (
            <span className="text-xs text-ink-muted">
              Gerada em {new Date(generatedAt).toLocaleString("pt-BR")}
            </span>
          )}
        </div>
        <p className="text-sm leading-6 text-ink">{analysis.resumoGeral}</p>

        <div className="grid gap-4 md:grid-cols-2">
          <section>
            <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
              <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
              Alertas prioritários
            </h3>
            {analysis.alertasPrioritarios.length === 0 ? (
              <p className="text-sm text-ink-muted">Nenhum alerta prioritário.</p>
            ) : (
              <ul className="space-y-2">
                {analysis.alertasPrioritarios.map((alert, index) => (
                  <li key={`${alert.publicacao}-${index}`} className="rounded-xl bg-page p-3 text-sm">
                    <p className="font-semibold text-ink">
                      {alert.publicacao} · {alert.situacao}
                    </p>
                    <p className="mt-1 text-ink-muted">{alert.motivo}</p>
                    <p className="mt-1 text-ink">Ação: {alert.acaoSugerida}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section>
            <h3 className="mb-2 text-sm font-semibold text-ink">Sugestões de reposição</h3>
            {analysis.sugestoesReposicao.length === 0 ? (
              <p className="text-sm text-ink-muted">Nenhuma sugestão de reposição.</p>
            ) : (
              <ul className="space-y-2">
                {analysis.sugestoesReposicao.map((suggestion, index) => (
                  <li key={`${suggestion.publicacao}-${index}`} className="rounded-xl bg-page p-3 text-sm">
                    <p className="font-semibold text-ink">
                      {suggestion.publicacao} · {suggestion.quantidadeSugerida} exemplares
                    </p>
                    <p className="mt-1 text-ink-muted">{suggestion.justificativa}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            ["Padrões identificados", analysis.padroesIdentificados],
            ["Riscos", analysis.riscos],
            ["Recomendações", analysis.recomendacoes],
          ].map(([title, entries]) => (
            <section key={title as string}>
              <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-ink">
                <CheckCircle2 className="h-4 w-4 text-brand" aria-hidden="true" />
                {title as string}
              </h3>
              {(entries as string[]).length === 0 ? (
                <p className="text-sm text-ink-muted">Nenhum item.</p>
              ) : (
                <ul className="list-inside list-disc space-y-1 text-sm text-ink-muted">
                  {(entries as string[]).map((entry, index) => (
                    <li key={`${index}-${entry}`}>{entry}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    )}
  </Card>
);
