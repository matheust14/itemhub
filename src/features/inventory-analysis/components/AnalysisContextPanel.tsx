import { RefreshCw, Sparkles } from "lucide-react";
import React from "react";

import { Button, Card } from "@/shared/components";

import type { StockIndicators } from "../types.js";

export const SUGGESTED_QUESTIONS = [
  "Quais itens estão abaixo do alerta mínimo?",
  "O que devo repor primeiro?",
  "Resuma a situação do estoque",
  "Quais publicações estão esgotadas?",
] as const;

const DONUT_COLORS = [
  { key: "esgotadas", color: "rgb(var(--ih-danger-solid))", label: "Esgotadas" },
  { key: "emAlerta", color: "rgb(var(--ih-warning-solid))", label: "Em alerta" },
  { key: "normal", color: "rgb(var(--ih-success-solid))", label: "Normal" },
  { key: "inativas", color: "rgb(var(--ih-ink-muted))", label: "Inativas" },
] as const;

const MiniStatusDonut: React.FC<{ indicators: StockIndicators }> = ({ indicators }) => {
  const size = 96;
  const strokeWidth = 12;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = indicators.totalPublicacoes || 1;
  const percentages = {
    esgotadas: (indicators.esgotadas / total) * 100,
    emAlerta: (indicators.emAlerta / total) * 100,
    normal: (indicators.normal / total) * 100,
    inativas: (indicators.inativas / total) * 100,
  };

  const values = DONUT_COLORS.map((segment) => percentages[segment.key]);
  const offsets = values.map((_, i) => values.slice(0, i).reduce((sum, value) => sum + value, 0));
  const segments = DONUT_COLORS.map((segment, i) => {
    const dash = (values[i] / 100) * circumference;
    const gap = circumference - dash;
    return (
      <circle
        key={segment.key}
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={segment.color}
        strokeWidth={strokeWidth}
        strokeDasharray={`${dash} ${gap}`}
        strokeDashoffset={-(offsets[i] / 100) * circumference}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    );
  });

  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label="Distribuição de publicações por situação"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgb(var(--ih-surface-muted))"
            strokeWidth={strokeWidth}
          />
          {segments}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-bold tabular-nums text-ink">{indicators.totalPublicacoes}</span>
          <span className="text-[10px] font-medium text-ink-muted">publicações</span>
        </div>
      </div>
      <ul className="min-w-0 flex-1 space-y-1">
        {DONUT_COLORS.map((segment) => (
          <li key={segment.key} className="flex items-center gap-2 text-xs">
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: segment.color }}
              aria-hidden="true"
            />
            <span className="truncate text-ink-secondary">{segment.label}</span>
            <span className="ml-auto font-semibold tabular-nums text-ink">
              {indicators.percentuais[segment.key as keyof StockIndicators["percentuais"]]}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

const summaryStats = (indicators: StockIndicators) => [
  { label: "Publicações", value: indicators.totalPublicacoes, tone: "text-ink" },
  { label: "Exemplares", value: indicators.totalExemplares, tone: "text-ink" },
  { label: "Disponíveis", value: indicators.exemplaresDisponiveis, tone: "text-primary-text" },
  { label: "Em alerta mínimo", value: indicators.emAlerta, tone: "text-warning" },
  { label: "Esgotadas", value: indicators.esgotadas, tone: "text-danger" },
];

interface AnalysisContextPanelProps {
  indicators: StockIndicators;
  hasAnalysis: boolean;
  generating: boolean;
  onGenerate: (force?: boolean) => void;
  onAsk: (question: string) => void;
}

export const AnalysisContextPanel: React.FC<AnalysisContextPanelProps> = ({
  indicators,
  hasAnalysis,
  generating,
  onGenerate,
  onAsk,
}) => {
  return (
    <div className="space-y-4">
      <Card className="p-4 sm:p-5">
        <h2 className="text-sm font-semibold text-ink">Dados analisados</h2>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {summaryStats(indicators).map((stat) => (
            <div key={stat.label} className="rounded-lg bg-surface-muted/60 px-3 py-2">
              <p className="text-[11px] font-medium text-ink-muted">{stat.label}</p>
              <p className={`mt-0.5 text-lg font-bold tabular-nums ${stat.tone}`}>
                {stat.value.toLocaleString("pt-BR")}
              </p>
            </div>
          ))}
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <MiniStatusDonut indicators={indicators} />
        </div>
        {(indicators.semMovimentacao90Dias > 0 || indicators.inativas > 0) && (
          <p className="mt-3 text-xs text-ink-muted">
            {indicators.semMovimentacao90Dias} publicação(ões) sem movimentação há pelo menos{" "}
            {indicators.diasLimiteSemMovimentacao} dias · {indicators.inativas} inativa(s).
          </p>
        )}
      </Card>

      <Card className="p-4 sm:p-5">
        <Button
          className="w-full"
          onClick={() => onGenerate(false)}
          disabled={generating}
          aria-label="Gerar análise completa do estoque"
        >
          <Sparkles className="mr-2 h-4 w-4" aria-hidden="true" />
          {generating ? "Analisando…" : "Gerar análise completa"}
        </Button>
        {hasAnalysis && (
          <Button
            variant="ghost"
            size="sm"
            className="mt-1 w-full"
            onClick={() => onGenerate(true)}
            disabled={generating}
          >
            <RefreshCw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
            Regenerar análise
          </Button>
        )}

        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Perguntas sugeridas</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {SUGGESTED_QUESTIONS.map((question) => (
              <button
                key={question}
                type="button"
                onClick={() => onAsk(question)}
                disabled={generating}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-left text-xs font-medium text-ink-secondary motion-fast hover:border-primary/40 hover:text-primary-text disabled:cursor-not-allowed disabled:opacity-50"
              >
                {question}
              </button>
            ))}
          </div>
        </div>
      </Card>
    </div>
  );
};
