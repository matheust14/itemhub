import { AlertCircle, Copy, Download, PackageSearch, Printer, RefreshCw } from "lucide-react";
import React, { useCallback } from "react";

import { DashboardLayout } from "@/app/layouts/DashboardLayout.js";
import { Button, Card, Skeleton, useToast } from "@/shared/components";

import { InventoryAnalysisAiPanel } from "../components/InventoryAnalysisAiPanel.js";
import { InventoryAnalysisCharts } from "../components/InventoryAnalysisCharts.js";
import { InventoryPublicationsTable } from "../components/InventoryPublicationsTable.js";
import { useInventoryAnalysis } from "../hooks/useInventoryAnalysis.js";

export const InventoryAnalysisPage: React.FC = () => {
  const { snapshot, loading, generating, loadError, analysisError, refresh, generate } =
    useInventoryAnalysis();
  const { showToast } = useToast();
  const indicators = snapshot?.indicadores;

  const copyReport = useCallback(async () => {
    if (!snapshot) return;
    const lines = [
      "Análise Inteligente de Estoque de Publicações",
      `Gerado em: ${new Date().toLocaleString("pt-BR")}`,
      `Total de publicações: ${indicators?.totalPublicacoes ?? 0}`,
      `Total de exemplares: ${indicators?.totalExemplares ?? 0}`,
      `Exemplares disponíveis: ${indicators?.exemplaresDisponiveis ?? 0}`,
      `Esgotadas: ${indicators?.esgotadas ?? 0} · Em alerta: ${indicators?.emAlerta ?? 0} · Normal: ${indicators?.normal ?? 0}`,
      "",
      snapshot.analiseIA?.resumoGeral || "Análise de IA ainda não gerada.",
      ...(snapshot.analiseIA?.recomendacoes || []).map((recommendation) => `- ${recommendation}`),
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      showToast("Relatório copiado.", "success");
    } catch {
      showToast("Não foi possível copiar. Verifique a permissão da área de transferência.", "error");
    }
  }, [indicators, showToast, snapshot]);

  const retryLoad = useCallback(() => refresh(), [refresh]);

  return (
    <DashboardLayout>
      <div className="space-y-5 pb-4">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <PackageSearch className="h-6 w-6 text-brand" aria-hidden="true" />
              <h1 className="text-2xl font-bold text-ink">Análise Inteligente de Estoque de Publicações</h1>
            </div>
            <p className="mt-2 text-sm text-ink-muted">
              Indicadores calculados a partir do acervo e de suas movimentações registradas.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={retryLoad} disabled={loading} aria-label="Atualizar dados">
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
              Atualizar dados
            </Button>
            <Button variant="secondary" onClick={() => void copyReport()} disabled={!snapshot}>
              <Copy className="mr-2 h-4 w-4" aria-hidden="true" />
              Copiar relatório
            </Button>
            <Button variant="secondary" onClick={() => window.print()} disabled={!snapshot}>
              <Printer className="mr-2 h-4 w-4" aria-hidden="true" />
              Exportar PDF / Imprimir
              <Download className="ml-2 h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </header>

        {loadError && (
          <div role="alert">
            <Card className="flex flex-wrap items-center justify-between gap-3 border-red-500/30 p-4">
              <p className="flex items-center gap-2 text-sm text-red-700 dark:text-red-300">
                <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                {loadError}
              </p>
              <Button variant="secondary" onClick={retryLoad}>
                Tentar novamente
              </Button>
            </Card>
          </div>
        )}

        {loading && !snapshot ? (
          <div className="space-y-4" aria-label="Carregando indicadores" aria-live="polite">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {Array.from({ length: 5 }, (_, index) => (
                <Skeleton key={index} className="h-28 rounded-2xl" />
              ))}
            </div>
            <Skeleton className="h-80 rounded-2xl" />
          </div>
        ) : snapshot && indicators ? (
          <>
            <section aria-label="Indicadores do estoque" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {[
                {
                  title: "Total de publicações",
                  value: indicators.totalPublicacoes,
                  subtitle: `${indicators.totalExemplares} exemplares cadastrados`,
                  tone: "text-ink",
                },
                {
                  title: "Exemplares disponíveis",
                  value: indicators.exemplaresDisponiveis,
                  subtitle: "Saldo atual no acervo",
                  tone: "text-brand",
                },
                {
                  title: "Esgotadas",
                  value: indicators.esgotadas,
                  subtitle: `${indicators.percentuais.esgotadas}% das publicações`,
                  tone: "text-red-600 dark:text-red-300",
                },
                {
                  title: "Em alerta",
                  value: indicators.emAlerta,
                  subtitle: `${indicators.percentuais.emAlerta}% das publicações`,
                  tone: "text-amber-600 dark:text-amber-300",
                },
                {
                  title: "Estoque normal",
                  value: indicators.normal,
                  subtitle: `${indicators.percentuais.normal}% das publicações`,
                  tone: "text-emerald-600 dark:text-emerald-300",
                },
              ].map((metric) => (
                <Card key={metric.title} className="p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                    {metric.title}
                  </p>
                  <p className={`mt-2 text-3xl font-bold ${metric.tone}`}>
                    {metric.value.toLocaleString("pt-BR")}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">{metric.subtitle}</p>
                </Card>
              ))}
            </section>

            {(indicators.semMovimentacao90Dias > 0 || indicators.inativas > 0) && (
              <p className="rounded-xl bg-page px-4 py-3 text-sm text-ink-muted">
                {indicators.semMovimentacao90Dias} publicação(ões) sem movimentação há pelo menos{" "}
                {indicators.diasLimiteSemMovimentacao} dias · {indicators.inativas} inativa(s).
              </p>
            )}

            <InventoryAnalysisCharts indicators={indicators} criticalPublications={snapshot.top10Criticas} />

            <InventoryAnalysisAiPanel
              analysis={snapshot.analiseIA}
              generatedAt={snapshot.analiseGeradaEm}
              loading={generating}
              error={analysisError}
              onGenerate={(force) => void generate(force)}
            />

            <InventoryPublicationsTable publications={snapshot.publicacoes} />
          </>
        ) : (
          !loadError && (
            <Card className="p-8 text-center">
              <PackageSearch className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
              <h2 className="mt-3 font-semibold text-ink">Estoque indisponível</h2>
              <p className="mt-1 text-sm text-ink-muted">Atualize os dados para tentar novamente.</p>
              <Button className="mt-4" onClick={retryLoad}>
                Atualizar dados
              </Button>
            </Card>
          )
        )}
      </div>
    </DashboardLayout>
  );
};
