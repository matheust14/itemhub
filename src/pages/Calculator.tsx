import React, { useState, useEffect } from "react";
import { coreStore, calculatorWrapper, CalcHistory } from "../services/api.js";
import { Card, Button, useToast } from "../components/UI.js";
import { Delete, Trash2, Clipboard } from "lucide-react";

type TabType = 'BASICA' | 'CIENTIFICA' | 'HISTORICO';

export const Calculator: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabType>('BASICA');
  const [display, setDisplay] = useState("0");
  const [equation, setEquation] = useState("");
  const [history, setHistory] = useState<CalcHistory[]>([]);
  const { showToast } = useToast();

  useEffect(() => {
    coreStore.refreshCalcHistory().then(() => {
      setHistory(coreStore.getCalcHistory());
    });
  }, []);

  const triggerHistoryRefresh = async () => {
    await coreStore.refreshCalcHistory();
    setHistory([...coreStore.getCalcHistory()]);
  };

  const appendChar = (char: string) => {
    if (display === "0" && char !== ".") {
      setDisplay(char);
    } else {
      setDisplay(display + char);
    }
  };

  const handleClear = () => {
    setDisplay("0");
    setEquation("");
  };

  const handleBackspace = () => {
    if (display.length > 1) {
      setDisplay(display.slice(0, -1));
    } else {
      setDisplay("0");
    }
  };

  const calculateStandard = async () => {
    try {
      const processed = display.replace(/×/g, "*").replace(/÷/g, "/");
      const res = Function(`return (${processed})`)();
      if (res === undefined || isNaN(res)) throw new Error("Expressão inválida");

      await coreStore.addCalcRow("Aritmética Básica", display, String(res));
      setDisplay(String(res));
      setEquation(`${display} =`);
      await triggerHistoryRefresh();
    } catch (err: any) {
      setDisplay("Erro");
    }
  };

  const runScientific = async (funcName: string) => {
    try {
      const val = parseFloat(display);
      let res = 0;
      let label = "";

      if (funcName === "sqrt") { res = calculatorWrapper.raizQuadrada(val); label = `√(${val})`; }
      else if (funcName === "sin") { res = calculatorWrapper.seno(val); label = `sin(${val}°)`; }
      else if (funcName === "cos") { res = calculatorWrapper.cosseno(val); label = `cos(${val}°)`; }
      else if (funcName === "tan") { res = calculatorWrapper.tangente(val); label = `tan(${val}°)`; }
      else if (funcName === "log") { res = calculatorWrapper.log10(val); label = `log10(${val})`; }
      else if (funcName === "ln") { res = calculatorWrapper.ln(val); label = `ln(${val})`; }
      else if (funcName === "exp") { res = calculatorWrapper.exp(val); label = `e^(${val})`; }
      else if (funcName === "sqr") { res = calculatorWrapper.areaQuadrado(val); label = `(${val})²`; }

      await coreStore.addCalcRow(funcName.toUpperCase(), label, String(res));
      setDisplay(String(res));
      setEquation(`${label} =`);
      await triggerHistoryRefresh();
    } catch (err: any) {
      showToast(err.message || "Erro matemático", "error");
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast("Resultado copiado para a área de transferência!", "success");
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
                  await coreStore.clearCalcHistory();
                  showToast("Histórico limpo.", "info");
                  triggerHistoryRefresh();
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
