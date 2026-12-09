import { Calculator as CalcIcon, Clipboard, Delete, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";

import { Button, Card, EmptyState, useToast } from "@/shared/components";

import {
  appendCalculatorInput,
  backspaceCalculatorInput,
  evaluateExpression,
} from "../domain/calculatorExpression.js";
import { calculatorWrapper } from "../domain/calculatorWrapper.js";
import {
  addCalcRow,
  type CalcHistory,
  clearCalcHistory,
  subscribeCalcHistory,
} from "../services/calculatorHistory.js";

type TabType = "BASICA" | "CIENTIFICA" | "HISTORICO";
type ScientificOperation = "sqrt" | "sin" | "cos" | "tan" | "log" | "ln" | "exp" | "sqr";

export const Calculator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>("BASICA");
  const [display, setDisplay] = useState("0");
  const [equation, setEquation] = useState("");
  const [hasCalculated, setHasCalculated] = useState(false);
  const [history, setHistory] = useState<CalcHistory[]>([]);
  const { showToast } = useToast();

  useEffect(() => {
    return subscribeCalcHistory(setHistory, (error) => {
      console.error("Falha ao acompanhar o histórico da calculadora:", error);
      showToast("Não foi possível carregar o histórico da calculadora.", "error");
    });
  }, [showToast]);

  const appendChar = (char: string) => {
    setDisplay(appendCalculatorInput(display, char, hasCalculated));
    setHasCalculated(false);
    setEquation("");
  };

  const handleClear = () => {
    setDisplay("0");
    setEquation("");
    setHasCalculated(false);
  };

  const handleBackspace = () => {
    setEquation("");
    setDisplay(backspaceCalculatorInput(display, hasCalculated));
    setHasCalculated(false);
  };

  const calculateStandard = async () => {
    const expression = display;
    let result: number;
    try {
      result = evaluateExpression(expression);
    } catch (error) {
      setDisplay("Erro");
      setEquation(`${expression} =`);
      showToast(error instanceof Error ? error.message : "Expressão inválida.", "error");
      return;
    }

    setDisplay(String(result));
    setEquation(`${expression} =`);
    setHasCalculated(true);
    try {
      await addCalcRow("Aritmética Básica", expression, String(result));
    } catch (error) {
      console.error("Não foi possível salvar o cálculo no histórico:", error);
      showToast("Cálculo realizado, mas não foi possível salvar no histórico.", "error");
    }
  };

  const runScientific = async (funcName: ScientificOperation) => {
    let value: number;
    let result: number;
    let label: string;

    try {
      value = evaluateExpression(display);
      switch (funcName) {
        case "sqrt":
          result = calculatorWrapper.raizQuadrada(value);
          label = `√(${value})`;
          break;
        case "sin":
          result = calculatorWrapper.seno(value);
          label = `sin(${value}°)`;
          break;
        case "cos":
          result = calculatorWrapper.cosseno(value);
          label = `cos(${value}°)`;
          break;
        case "tan":
          result = calculatorWrapper.tangente(value);
          label = `tan(${value}°)`;
          break;
        case "log":
          result = calculatorWrapper.log10(value);
          label = `log10(${value})`;
          break;
        case "ln":
          result = calculatorWrapper.ln(value);
          label = `ln(${value})`;
          break;
        case "exp":
          result = calculatorWrapper.exp(value);
          label = `e^(${value})`;
          break;
        case "sqr":
          result = calculatorWrapper.areaQuadrado(value);
          label = `(${value})²`;
          break;
        default:
          throw new Error("Operação científica inválida.");
      }
      if (!Number.isFinite(result)) throw new Error("Resultado fora do intervalo permitido.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Erro matemático.", "error");
      return;
    }

    setDisplay(String(result));
    setEquation(`${label} =`);
    setHasCalculated(true);
    try {
      await addCalcRow(funcName.toUpperCase(), label, String(result));
    } catch (error) {
      console.error("Não foi possível salvar o cálculo no histórico:", error);
      showToast("Cálculo realizado, mas não foi possível salvar no histórico.", "error");
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Resultado copiado para a área de transferência!", "success");
    } catch (error) {
      console.error("Não foi possível copiar o resultado:", error);
      showToast("Não foi possível copiar o resultado.", "error");
    }
  };

  const tabs: { id: TabType; label: string }[] = [
    { id: "BASICA", label: "Aritmética Básica" },
    { id: "CIENTIFICA", label: "Fórmulas Científicas" },
    { id: "HISTORICO", label: "Histórico Local" },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
      <Card className="lg:col-span-1 p-3 sm:p-4 space-y-1.5">
        <span className="text-[11px] tracking-wider uppercase text-ink-muted block px-3 mb-2 font-semibold">
          Motor Matemático
        </span>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`w-full min-h-[40px] text-left px-3 py-2 text-xs font-medium rounded-xl motion-fast ${
              activeTab === t.id
                ? "bg-primary text-white font-semibold shadow-ih-xs"
                : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
            }`}
          >
            {t.label}
          </button>
        ))}
      </Card>

      <Card className="lg:col-span-3 space-y-5">
        {(activeTab === "BASICA" || activeTab === "CIENTIFICA") && (
          <div className="space-y-4">
            <div className="bg-surface-muted border border-line rounded-2xl p-5 text-right font-mono relative overflow-hidden">
              <span className="text-xs text-ink-muted block h-5 truncate">{equation}</span>
              <span className="text-3xl sm:text-4xl font-bold text-ink block mt-1 tracking-tight tabular-nums break-all">
                {display}
              </span>
            </div>

            {activeTab === "CIENTIFICA" && (
              <div className="grid grid-cols-4 gap-2 bg-surface-muted/50 p-3 rounded-2xl border border-line">
                <Button variant="accent" size="sm" onClick={() => runScientific("sqrt")}>
                  &radic;
                </Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("sin")}>
                  sin
                </Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("cos")}>
                  cos
                </Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("tan")}>
                  tan
                </Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("log")}>
                  log10
                </Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("ln")}>
                  ln
                </Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("exp")}>
                  e<sup>x</sup>
                </Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("sqr")}>
                  x&sup2;
                </Button>
              </div>
            )}

            <div className="grid grid-cols-4 gap-2.5">
              <Button variant="danger" size="lg" onClick={handleClear}>
                AC
              </Button>
              <Button variant="secondary" size="lg" onClick={handleBackspace} aria-label="Apagar">
                <Delete className="w-4 h-4" />
              </Button>
              <Button variant="secondary" size="lg" onClick={() => appendChar("%")}>
                %
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="text-primary-text font-bold text-base"
                onClick={() => appendChar("÷")}
              >
                &divide;
              </Button>

              {["7", "8", "9"].map((n) => (
                <Button
                  key={n}
                  variant="outline"
                  size="lg"
                  className="font-semibold text-base tabular-nums"
                  onClick={() => appendChar(n)}
                >
                  {n}
                </Button>
              ))}
              <Button
                variant="secondary"
                size="lg"
                className="text-primary-text font-bold text-base"
                onClick={() => appendChar("×")}
              >
                &times;
              </Button>

              {["4", "5", "6"].map((n) => (
                <Button
                  key={n}
                  variant="outline"
                  size="lg"
                  className="font-semibold text-base tabular-nums"
                  onClick={() => appendChar(n)}
                >
                  {n}
                </Button>
              ))}
              <Button
                variant="secondary"
                size="lg"
                className="text-primary-text font-bold text-base"
                onClick={() => appendChar("-")}
              >
                −
              </Button>

              {["1", "2", "3"].map((n) => (
                <Button
                  key={n}
                  variant="outline"
                  size="lg"
                  className="font-semibold text-base tabular-nums"
                  onClick={() => appendChar(n)}
                >
                  {n}
                </Button>
              ))}
              <Button
                variant="secondary"
                size="lg"
                className="text-primary-text font-bold text-base"
                onClick={() => appendChar("+")}
              >
                +
              </Button>

              <Button
                variant="outline"
                size="lg"
                className="col-span-2 font-semibold text-base tabular-nums"
                onClick={() => appendChar("0")}
              >
                0
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="font-semibold text-base"
                onClick={() => appendChar(".")}
              >
                .
              </Button>
              <Button variant="primary" size="lg" className="text-base font-bold" onClick={calculateStandard}>
                =
              </Button>
            </div>
          </div>
        )}

        {activeTab === "HISTORICO" && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-display font-semibold text-sm text-ink">Histórico de cálculos recentes</h3>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await clearCalcHistory();
                      showToast("Histórico limpo.", "info");
                    } catch (error) {
                      console.error("Não foi possível limpar o histórico da calculadora:", error);
                      showToast("Não foi possível limpar o histórico.", "error");
                    }
                  }}
                  className="text-xs text-danger hover:underline inline-flex items-center gap-1.5 font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Limpar tudo
                </button>
              )}
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {history.length === 0 ? (
                <EmptyState
                  icon={<CalcIcon className="w-5 h-5" />}
                  title="Nenhum cálculo registrado"
                  description="Os resultados calculados aparecerão aqui para cópia rápida."
                />
              ) : (
                history.map((h) => (
                  <div
                    key={h.id}
                    className="p-3.5 bg-surface-muted/50 rounded-xl border border-line flex justify-between items-center gap-3"
                  >
                    <div className="min-w-0">
                      <span className="text-[11px] text-ink-muted block uppercase tracking-wide">
                        {h.operation}
                      </span>
                      <span className="text-ink-secondary font-medium text-xs block mt-0.5 truncate">
                        {h.inputs}
                      </span>
                    </div>
                    <div className="text-right flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-primary-text font-bold text-sm tabular-nums">
                        {h.result}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(h.result)}
                        aria-label={`Copiar ${h.result}`}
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
        )}
      </Card>
    </div>
  );
};
