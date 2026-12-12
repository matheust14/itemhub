import { Calculator as CalcIcon, Clipboard, Trash2 } from "lucide-react";
import React from "react";

import { EmptyState, IconBadge } from "@/shared/components";

import type { CalcHistory } from "../services/calculatorHistory.js";

interface CalculatorHistoryPanelProps {
  history: CalcHistory[];
  onClear: () => void;
  onCopy: (value: string) => void;
}

export const CalculatorHistoryPanel: React.FC<CalculatorHistoryPanelProps> = ({
  history,
  onClear,
  onCopy,
}) => (
  <div className="space-y-4">
    <div className="flex justify-between items-center">
      <h3 className="font-display font-semibold text-sm text-ink flex items-center gap-2">
        <IconBadge icon={CalcIcon} tone="primary" size="sm" />
        Histórico de cálculos recentes
      </h3>
      {history.length > 0 && (
        <button
          type="button"
          onClick={onClear}
          className="text-xs text-danger hover:underline inline-flex items-center gap-1.5 font-medium"
        >
          <Trash2 className="w-3.5 h-3.5" /> Limpar tudo
        </button>
      )}
    </div>

    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
      {history.length === 0 ? (
        <EmptyState
          icon={CalcIcon}
          title="Nenhum cálculo registrado"
          description="Os resultados calculados aparecerão aqui para cópia rápida."
        />
      ) : (
        history.map((entry) => (
          <div
            key={entry.id}
            className="p-3.5 bg-surface-muted/50 rounded-xl border border-line flex justify-between items-center gap-3"
          >
            <div className="min-w-0">
              <span className="text-[11px] text-ink-muted block uppercase tracking-wide">
                {entry.operation}
              </span>
              <span className="text-ink-secondary font-medium text-xs block mt-0.5 truncate">
                {entry.inputs}
              </span>
            </div>
            <div className="text-right flex items-center gap-2.5 shrink-0">
              <span className="font-mono text-primary-text font-bold text-sm tabular-nums">
                {entry.result}
              </span>
              <button
                type="button"
                onClick={() => onCopy(entry.result)}
                aria-label={`Copiar ${entry.result}`}
                title="Copiar"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast"
              >
                <Clipboard className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))
      )}
    </div>
  </div>
);
