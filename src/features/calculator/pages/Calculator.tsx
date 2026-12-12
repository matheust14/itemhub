import { Calculator as CalculatorIcon } from "lucide-react";
import React, { useEffect, useState } from "react";

import { Card, PageHeader, useConfirm, useToast } from "@/shared/components";

import { CalculatorHistoryPanel } from "../components/CalculatorHistoryPanel.js";
import { CalculatorKeypad } from "../components/CalculatorKeypad.js";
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
import type { CalculatorTab, ScientificOperation } from "../types.js";

export const Calculator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<CalculatorTab>("BASICA");
  const [display, setDisplay] = useState("0");
  const [equation, setEquation] = useState("");
  const [hasCalculated, setHasCalculated] = useState(false);
  const [history, setHistory] = useState<CalcHistory[]>([]);
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();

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

  const handleClearHistory = async () => {
    const accepted = await confirm({
      title: "Limpar histórico",
      description: "Todos os cálculos salvos no histórico local serão apagados permanentemente.",
      confirmText: "Limpar histórico",
      variant: "danger",
      onConfirm: async () => {
        try {
          await clearCalcHistory();
          showToast("Histórico limpo.", "info");
        } catch (error) {
          console.error("Não foi possível limpar o histórico da calculadora:", error);
          showToast("Não foi possível limpar o histórico.", "error");
          throw error;
        }
      },
    });
    void accepted;
  };

  const tabs: { id: CalculatorTab; label: string }[] = [
    { id: "BASICA", label: "Aritmética Básica" },
    { id: "CIENTIFICA", label: "Fórmulas Científicas" },
    { id: "HISTORICO", label: "Histórico Local" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        icon={CalculatorIcon}
        title="Calculadora"
        description="Aritmética básica e fórmulas científicas com histórico local."
      />
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start max-w-5xl mx-auto">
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
          <div className="max-w-xl mx-auto">
            <CalculatorKeypad
              activeTab={activeTab}
              display={display}
              equation={equation}
              onAppend={appendChar}
              onClear={handleClear}
              onBackspace={handleBackspace}
              onCalculate={calculateStandard}
              onScientific={runScientific}
            />
          </div>
          {activeTab === "HISTORICO" && (
            <CalculatorHistoryPanel
              history={history}
              onClear={() => void handleClearHistory()}
              onCopy={copyToClipboard}
            />
          )}
        </Card>
      </div>
      {dialog}
    </div>
  );
};
