import React, { useState, useEffect } from "react";
import { coreStore, calculatorWrapper, CalcHistory } from "../services/api.js";
import { Card, Button, useToast } from "../components/UI.js";
import { Delete, Trash2, Clipboard } from "lucide-react";
import {
  appendCalculatorInput,
  backspaceCalculatorInput,
  evaluateExpression
} from "../lib/calculatorExpression.js";

type TabType = 'BASICA' | 'CIENTIFICA' | 'HISTORICO';
type ScientificOperation = "sqrt" | "sin" | "cos" | "tan" | "log" | "ln" | "exp" | "sqr";

export const Calculator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('BASICA');
  const [display, setDisplay] = useState("0");
  const [equation, setEquation] = useState("");
  const [hasCalculated, setHasCalculated] = useState(false);
  const [history, setHistory] = useState<CalcHistory[]>([]);
  const { showToast } = useToast();

  useEffect(() => {
    return coreStore.subscribeCalcHistory(setHistory, (error) => {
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
      await coreStore.addCalcRow("Aritmética Básica", expression, String(result));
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
        case "sqrt": result = calculatorWrapper.raizQuadrada(value); label = `√(${value})`; break;
        case "sin": result = calculatorWrapper.seno(value); label = `sin(${value}°)`; break;
        case "cos": result = calculatorWrapper.cosseno(value); label = `cos(${value}°)`; break;
        case "tan": result = calculatorWrapper.tangente(value); label = `tan(${value}°)`; break;
        case "log": result = calculatorWrapper.log10(value); label = `log10(${value})`; break;
        case "ln": result = calculatorWrapper.ln(value); label = `ln(${value})`; break;
        case "exp": result = calculatorWrapper.exp(value); label = `e^(${value})`; break;
        case "sqr": result = calculatorWrapper.areaQuadrado(value); label = `(${value})²`; break;
        default: throw new Error("Operação científica inválida.");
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
      await coreStore.addCalcRow(funcName.toUpperCase(), label, String(result));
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
    { id: 'BASICA', label: "Aritmética Básica" },
    { id: 'CIENTIFICA', label: "Fórmulas Científicas" },
    { id: 'HISTORICO', label: "Histórico Local" },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
      {/* Abas e Menus de Operação */}
      <Card className="lg:col-span-1 p-3 space-y-1 bg-dark-800/80 border border-dark-700/80">
        <span className="text-[10px] font-mono tracking-widest uppercase text-gray-500 block px-3 mb-2 font-semibold">Motor Matemático</span>
        {tabs.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-xl transition-all ${
              activeTab === t.id ? 'bg-primary-500 text-white shadow-lg shadow-primary-500/20' : 'text-gray-400 hover:bg-dark-700/60 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </Card>

      {/* Painel Central / Teclado */}
      <Card className="lg:col-span-3 space-y-4">
        {(activeTab === 'BASICA' || activeTab === 'CIENTIFICA') && (
          <div className="space-y-4">
            {/* Display Grande */}
            <div className="bg-dark-900 border border-dark-700/80 rounded-2xl p-5 text-right font-mono relative overflow-hidden shadow-inner">
              <span className="text-xs text-gray-500 block h-4 truncate">{equation}</span>
              <span className="text-3xl font-black text-white block mt-1 tracking-tight break-all">{display}</span>
            </div>

            {/* Funções Científicas */}
            {activeTab === 'CIENTIFICA' && (
              <div className="grid grid-cols-4 gap-2 bg-dark-900/40 p-2.5 rounded-2xl border border-dark-700/60">
                <Button variant="accent" size="sm" onClick={() => runScientific("sqrt")}>&radic;</Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("sin")}>sin</Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("cos")}>cos</Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("tan")}>tan</Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("log")}>log10</Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("ln")}>ln</Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("exp")}>e<sup>x</sup></Button>
                <Button variant="accent" size="sm" onClick={() => runScientific("sqr")}>x&sup2;</Button>
              </div>
            )}

            {/* Teclado Numérico Principal */}
            <div className="grid grid-cols-4 gap-2.5">
              <Button variant="danger" onClick={handleClear}>AC</Button>
              <Button variant="secondary" onClick={handleBackspace}><Delete className="w-4 h-4" /></Button>
              <Button variant="secondary" onClick={() => appendChar("%")}>%</Button>
              <Button variant="secondary" className="text-accent-blue font-bold text-base" onClick={() => appendChar("÷")}>&divide;</Button>

              {["7", "8", "9"].map(n => <Button key={n} variant="secondary" className="bg-dark-700/60" onClick={() => appendChar(n)}>{n}</Button>)}
              <Button variant="secondary" className="text-accent-blue font-bold text-base" onClick={() => appendChar("×")}>&times;</Button>

              {["4", "5", "6"].map(n => <Button key={n} variant="secondary" className="bg-dark-700/60" onClick={() => appendChar(n)}>{n}</Button>)}
              <Button variant="secondary" className="text-accent-blue font-bold text-base" onClick={() => appendChar("-")}>-</Button>

              {["1", "2", "3"].map(n => <Button key={n} variant="secondary" className="bg-dark-700/60" onClick={() => appendChar(n)}>{n}</Button>)}
              <Button variant="secondary" className="text-accent-blue font-bold text-base" onClick={() => appendChar("+")}>+</Button>

              <Button variant="secondary" className="col-span-2 bg-dark-700/60" onClick={() => appendChar("0")}>0</Button>
              <Button variant="secondary" className="bg-dark-700/60" onClick={() => appendChar(".")}>.</Button>
              <Button variant="primary" className="text-base font-bold" onClick={calculateStandard}>=</Button>
            </div>
          </div>
        )}

        {/* Tab Histórico Visual */}
        {activeTab === 'HISTORICO' && (
          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-gray-200">Histórico de Cálculos Recentes</h3>
              <button
                onClick={async () => {
                  try {
                    await coreStore.clearCalcHistory();
                    showToast("Histórico limpo.", "info");
                  } catch (error) {
                    console.error("Não foi possível limpar o histórico da calculadora:", error);
                    showToast("Não foi possível limpar o histórico.", "error");
                  }
                }}
                className="text-[10px] text-red-400 hover:underline flex items-center gap-1"
              >
                <Trash2 className="w-3 h-3" /> Limpar tudo
              </button>
            </div>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1 custom-scrollbar">
              {history.length === 0 ? (
                <p className="p-8 text-center text-gray-500 italic border border-dashed border-dark-700 rounded-xl">
                  Nenhum cálculo efetuado nesta sessão.
                </p>
              ) : (
                history.map(h => (
                  <div key={h.id} className="p-3 bg-dark-900/60 rounded-xl border border-dark-700 flex justify-between items-center">
                    <div>
                      <span className="text-[10px] text-gray-500 block uppercase font-mono">{h.operation}</span>
                      <span className="text-gray-300 font-medium block mt-0.5">{h.inputs}</span>
                    </div>
                    <div className="text-right flex items-center gap-3">
                      <span className="font-mono text-accent-blue font-bold text-sm">{h.result}</span>
                      <button onClick={() => copyToClipboard(h.result)} className="text-gray-500 hover:text-white p-1 transition-colors" title="Copiar"><Clipboard className="w-3.5 h-3.5" /></button>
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
