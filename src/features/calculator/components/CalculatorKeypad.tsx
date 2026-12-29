import { Delete } from "lucide-react";
import React from "react";

import { Button, SectionPanel } from "@/shared/components";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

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

const ACCENT = SECTION_TONES.calculator.accent;

const keyBase =
  "ih-tap flex h-14 min-w-0 items-center justify-center rounded-[28px] border border-line bg-surface px-2 text-base font-semibold text-ink tabular-nums whitespace-nowrap motion-fast hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 disabled:opacity-50 disabled:pointer-events-none";

const opKey = `${keyBase} text-primary-text`;

export const CalculatorKeypad: React.FC<CalculatorKeypadProps> = ({
  activeTab,
  display,
  equation,
  onAppend,
  onClear,
  onBackspace,
  onCalculate,
  onScientific,
}) => (
  <div className="flex flex-col gap-2">
    <SectionPanel accent={ACCENT} className="!p-3.5">
      <span className="block h-5 truncate text-right text-xs text-ink-muted">{equation}</span>
      <span className="mt-1 block min-h-20 break-all text-right font-mono text-4xl font-bold tracking-tight text-ink tabular-nums sm:text-[44px]">
        {display}
      </span>
    </SectionPanel>

    {activeTab === "CIENTIFICA" && (
      <div className="grid grid-cols-4 gap-2 rounded-[18px] border border-line bg-surface-muted/50 p-3">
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

    <div className="grid grid-cols-4 gap-2">
      <button type="button" className={keyBase} onClick={onClear}>
        AC
      </button>
      <button type="button" className={keyBase} onClick={onBackspace} aria-label="Apagar">
        <Delete className="h-5 w-5" aria-hidden="true" />
      </button>
      <button type="button" className={keyBase} onClick={() => onAppend("%")}>
        %
      </button>
      <button type="button" className={opKey} onClick={() => onAppend("÷")} aria-label="Dividir">
        &divide;
      </button>

      {["7", "8", "9"].map((value) => (
        <button key={value} type="button" className={keyBase} onClick={() => onAppend(value)}>
          {value}
        </button>
      ))}
      <button type="button" className={opKey} onClick={() => onAppend("×")} aria-label="Multiplicar">
        &times;
      </button>

      {["4", "5", "6"].map((value) => (
        <button key={value} type="button" className={keyBase} onClick={() => onAppend(value)}>
          {value}
        </button>
      ))}
      <button type="button" className={opKey} onClick={() => onAppend("-")} aria-label="Subtrair">
        −
      </button>

      {["1", "2", "3"].map((value) => (
        <button key={value} type="button" className={keyBase} onClick={() => onAppend(value)}>
          {value}
        </button>
      ))}
      <button type="button" className={opKey} onClick={() => onAppend("+")} aria-label="Somar">
        +
      </button>

      <button
        type="button"
        className={`${keyBase} col-span-2`}
        onClick={() => onAppend("0")}
      >
        0
      </button>
      <button type="button" className={keyBase} onClick={() => onAppend(".")}>
        .
      </button>
      <button
        type="button"
        className={`${keyBase} border-primary bg-primary text-[rgb(var(--ih-on-primary))] hover:bg-primary-hover`}
        onClick={onCalculate}
      >
        =
      </button>
    </div>
  </div>
);
