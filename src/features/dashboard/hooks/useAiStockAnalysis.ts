import { useCallback, useState } from "react";

import {
  type AiStockAnalysis,
  requestAiStockAnalysis,
  type StockAnalysisPeriod,
} from "../services/aiStockAnalysis.js";

export function useAiStockAnalysis() {
  const [periodDays, setPeriodDays] = useState<StockAnalysisPeriod>(30);
  const [analysis, setAnalysis] = useState<AiStockAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const changePeriod = useCallback((period: StockAnalysisPeriod) => {
    setPeriodDays(period);
    setAnalysis(null);
    setError("");
  }, []);

  const analyze = useCallback(async () => {
    setLoading(true);
    setError("");
    setAnalysis(null);
    try {
      setAnalysis(await requestAiStockAnalysis(periodDays));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Não foi possível gerar a análise.");
    } finally {
      setLoading(false);
    }
  }, [periodDays]);

  return { periodDays, changePeriod, analysis, loading, error, analyze };
}
