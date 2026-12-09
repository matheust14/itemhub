import { Delete } from "lucide-react";
import React from "react";

import { Button } from "@/shared/components";

import type { CalculatorTab, ScientificOperation } from "../types.js";

interface CalculatorKeypadProps {
  activeTab: CalculatorTab;
  display: string;
  equation: string;
  onAppend: (value: string) => void;
  onClear: () => void;
  onBackspace: () => void;
  onCalculate: () => void;
  onScientific: (operation: ScientificOperation) => void;
}

export const CalculatorKeypad: React.FC<CalculatorKeypadProps> = ({
  activeTab,
  display,
  equation,
  onAppend,
  onClear,
  onBackspace,
  onCalculate,
  onScientific,
}) =>
  activeTab === "BASICA" || activeTab === "CIENTIFICA" ? (
    <div className="space-y-4">
      <div className="bg-surface-muted border border-line rounded-2xl p-5 text-right font-mono relative overflow-hidden">
        <span className="text-xs text-ink-muted block h-5 truncate">{equation}</span>
        <span className="text-3xl sm:text-4xl font-bold text-ink block mt-1 tracking-tight tabular-nums break-all">
          {display}
        </span>
      </div>

      {activeTab === "CIENTIFICA" && (
        <div className="grid grid-cols-4 gap-2 bg-surface-muted/50 p-3 rounded-2xl border border-line">
          <Button variant="accent" size="sm" onClick={() => onScientific("sqrt")}>
            &radic;
          </Button>
          <Button variant="accent" size="sm" onClick={() => onScientific("sin")}>
            sin
          </Button>
          <Button variant="accent" size="sm" onClick={() => onScientific("cos")}>
            cos
          </Button>
          <Button variant="accent" size="sm" onClick={() => onScientific("tan")}>
            tan
          </Button>
          <Button variant="accent" size="sm" onClick={() => onScientific("log")}>
            log10
          </Button>
          <Button variant="accent" size="sm" onClick={() => onScientific("ln")}>
            ln
          </Button>
          <Button variant="accent" size="sm" onClick={() => onScientific("exp")}>
            e<sup>x</sup>
          </Button>
          <Button variant="accent" size="sm" onClick={() => onScientific("sqr")}>
            x&sup2;
          </Button>
        </div>
      )}

      <div className="grid grid-cols-4 gap-2.5">
        <Button variant="danger" size="lg" onClick={onClear}>
          AC
        </Button>
        <Button variant="secondary" size="lg" onClick={onBackspace} aria-label="Apagar">
          <Delete className="w-4 h-4" />
        </Button>
        <Button variant="secondary" size="lg" onClick={() => onAppend("%")}>
          %
        </Button>
        <Button
          variant="secondary"
          size="lg"
          className="text-primary-text font-bold text-base"
          onClick={() => onAppend("÷")}
        >
          &divide;
        </Button>

        {["7", "8", "9"].map((value) => (
          <Button
            key={value}
            variant="outline"
            size="lg"
            className="font-semibold text-base tabular-nums"
            onClick={() => onAppend(value)}
          >
            {value}
          </Button>
        ))}
        <Button
          variant="secondary"
          size="lg"
          className="text-primary-text font-bold text-base"
          onClick={() => onAppend("×")}
        >
          &times;
        </Button>

        {["4", "5", "6"].map((value) => (
          <Button
            key={value}
            variant="outline"
            size="lg"
            className="font-semibold text-base tabular-nums"
            onClick={() => onAppend(value)}
          >
            {value}
          </Button>
        ))}
        <Button
          variant="secondary"
          size="lg"
          className="text-primary-text font-bold text-base"
          onClick={() => onAppend("-")}
        >
          −
        </Button>

        {["1", "2", "3"].map((value) => (
          <Button
            key={value}
            variant="outline"
            size="lg"
            className="font-semibold text-base tabular-nums"
            onClick={() => onAppend(value)}
          >
            {value}
          </Button>
        ))}
        <Button
          variant="secondary"
          size="lg"
          className="text-primary-text font-bold text-base"
          onClick={() => onAppend("+")}
        >
          +
        </Button>

        <Button
          variant="outline"
          size="lg"
          className="col-span-2 font-semibold text-base tabular-nums"
          onClick={() => onAppend("0")}
        >
          0
        </Button>
        <Button variant="outline" size="lg" className="font-semibold text-base" onClick={() => onAppend(".")}>
          .
        </Button>
        <Button variant="primary" size="lg" className="text-base font-bold" onClick={onCalculate}>
          =
        </Button>
      </div>
    </div>
  ) : null;
