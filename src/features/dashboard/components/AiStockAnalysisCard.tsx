import { AlertCircle, Lightbulb, Sparkles } from "lucide-react";
import React from "react";

import { usePermission } from "@/core/security/usePermission.js";
import { Button, SectionPanel, Select, Skeleton } from "@/shared/components";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

import { useAiStockAnalysis } from "../hooks/useAiStockAnalysis.js";
import type { StockAnalysisPriority } from "../services/aiStockAnalysis.js";

const priorityLabels: Record<StockAnalysisPriority, string> = {
  LOW: "Informação",
  MEDIUM: "Atenção",
  HIGH: "Prioridade",
};

const priorityStyles: Record<StockAnalysisPriority, string> = {
  LOW: "bg-surface-muted text-ink-secondary",
  MEDIUM: "bg-warning/10 text-warning",
  HIGH: "bg-danger/10 text-danger",
};

export const AiStockAnalysisCard: React.FC = () => {
  const canView = usePermission("view");
  const { periodDays, changePeriod, analysis, loading, error, analyze } = useAiStockAnalysis();

  if (!canView) return null;

  return (
    <SectionPanel accent={SECTION_TONES.analysis.accent} className="p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-2.5 text-primary-text">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-ink">
              Análise inteligente de exemplares
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Gere observações a partir dos indicadores agregados do Estoque e das movimentações de
              exemplares.
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-2 min-[420px]:flex-row min-[420px]:items-end">
          <Select
            label="Período"
            value={periodDays}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (value === 7 || value === 30 || value === 365) {
                changePeriod(value);
              }
            }}
            className="min-w-32"
            options={[
              { value: "7", label: "7 dias" },
              { value: "30", label: "30 dias" },
              { value: "365", label: "12 meses" },
            ]}
          />
          <Button
            variant="primary"
            size="md"
            className="min-h-11 whitespace-nowrap"
            isLoading={loading}
            onClick={() => void analyze()}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Analisar quantidades
          </Button>
        </div>
      </div>

      {error && (
        <div
          className="mt-4 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/5 p-3 text-sm text-danger"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="mt-5 space-y-3" aria-label="Gerando análise" aria-live="polite">
          <Skeleton className="h-5 w-full max-w-2xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
          <Skeleton className="h-16 w-full rounded-xl" />
        </div>
      )}

      {!loading && !error && !analysis && (
        <p className="mt-4 text-xs text-ink-muted">
          A análise é opcional e pode levar alguns segundos. Somente estatísticas agregadas são enviadas ao
          provedor de IA.
        </p>
      )}

      {!loading && analysis && (
        <div className="mt-5 space-y-4" aria-live="polite">
          <div className="rounded-xl border border-line bg-surface-subtle p-4">
            <p className="text-sm leading-relaxed text-ink">{analysis.summary}</p>
            <p className="mt-2 text-xs text-ink-muted">
              Período: {analysis.periodDays === 365 ? "12 meses" : `${analysis.periodDays} dias`} · Gerado{" "}
              <time dateTime={analysis.generatedAt}>
                {new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(
                  new Date(analysis.generatedAt)
                )}
              </time>
            </p>
          </div>
          {analysis.observations.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {analysis.observations.map((observation, index) => (
                <li key={`${observation.title}-${index}`} className="rounded-xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                      <h3 className="text-sm font-semibold text-ink">{observation.title}</h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-semibold ${priorityStyles[observation.priority]}`}
                    >
                      {priorityLabels[observation.priority]}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-ink-secondary">{observation.detail}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-secondary">
              Não foram identificados pontos que exijam destaque neste período.
            </p>
          )}
          <p className="text-xs text-ink-muted">
            Conteúdo gerado por IA para apoio à decisão; confira os indicadores antes de agir.
          </p>
        </div>
      )}
    </SectionPanel>
  );
};
