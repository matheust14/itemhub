import { useCallback, useEffect, useState } from "react";

import { generateInventoryAnalysis, getInventoryAnalysis } from "../services/inventoryAnalysis.js";
import type { InventoryAnalysisSnapshot } from "../types.js";

export function useInventoryAnalysis() {
  const [snapshot, setSnapshot] = useState<InventoryAnalysisSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [analysisError, setAnalysisError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => setRefreshKey((current) => current + 1), []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    void getInventoryAnalysis()
      .then((result) => {
        if (active) setSnapshot(result);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : "Não foi possível carregar os dados da análise."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshKey]);

  const generate = useCallback(async (force = false): Promise<InventoryAnalysisSnapshot | null> => {
    setGenerating(true);
    setAnalysisError("");
    try {
      const result = await generateInventoryAnalysis(force);
      setSnapshot(result);
      return result;
    } catch (error) {
      setAnalysisError(error instanceof Error ? error.message : "Não foi possível gerar a análise com IA.");
      return null;
    } finally {
      setGenerating(false);
    }
  }, []);

  return { snapshot, loading, generating, loadError, analysisError, refresh, generate };
}
