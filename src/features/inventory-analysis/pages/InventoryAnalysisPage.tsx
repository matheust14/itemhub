import { AlertCircle, Copy, PackageSearch, Printer, RefreshCw } from "lucide-react";
import React, { useCallback, useRef, useState } from "react";

import { formatAiModelName } from "@/config.js";
import { Button, Card, PageHeader, Skeleton, Tabs, useToast } from "@/shared/components";

import { AnalysisChat, type AnalysisChatMessage } from "../components/AnalysisChat.js";
import { AnalysisContextPanel } from "../components/AnalysisContextPanel.js";
import { analysisToMarkdown } from "../components/analysisMarkdown.js";
import { InventoryAnalysisCharts } from "../components/InventoryAnalysisCharts.js";
import { InventoryPublicationsTable } from "../components/InventoryPublicationsTable.js";
import { useInventoryAnalysis } from "../hooks/useInventoryAnalysis.js";

const newMessageId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const GENERATE_PROMPT = "Gerar análise completa do estoque";

type MobileTab = "chat" | "context";

export const InventoryAnalysisPage: React.FC = () => {
  const { snapshot, loading, generating, loadError, analysisError, refresh, generate } =
    useInventoryAnalysis();
  const { showToast } = useToast();
  const indicators = snapshot?.indicadores;

  const [messages, setMessages] = useState<AnalysisChatMessage[]>([]);
  const [mobileTab, setMobileTab] = useState<MobileTab>("chat");
  const lastRequestRef = useRef<{ prompt: string; force: boolean } | null>(null);

  const modelLabel = formatAiModelName(snapshot?.analiseModelo);

  const copyReport = useCallback(async () => {
    if (!snapshot) return;
    const lines = [
      "Análise inteligente de quantidades de exemplares",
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

  const askQuestion = useCallback(
    async (question: string, force = false) => {
      if (generating || !indicators) return;
      lastRequestRef.current = { prompt: question, force };
      setMessages((previous) => [
        ...previous,
        { id: newMessageId(), role: "user", content: question, createdAt: new Date() },
      ]);
      const result = await generate(force);
      const analysis = result?.analiseIA;
      if (analysis) {
        setMessages((previous) => [
          ...previous,
          {
            id: newMessageId(),
            role: "assistant",
            content: analysisToMarkdown(analysis),
            createdAt: new Date(),
            modelLabel: formatAiModelName(result?.analiseModelo),
          },
        ]);
      }
    },
    [generate, generating, indicators]
  );

  const handleGenerate = useCallback(
    (force = false) => void askQuestion(GENERATE_PROMPT, force),
    [askQuestion]
  );

  const handleRetry = useCallback(() => {
    const last = lastRequestRef.current;
    if (last) void askQuestion(last.prompt, last.force);
  }, [askQuestion]);

  const handleClear = useCallback(() => setMessages([]), []);

  const retryLoad = useCallback(() => refresh(), [refresh]);

  const contextPanel = indicators ? (
    <AnalysisContextPanel
      indicators={indicators}
      hasAnalysis={Boolean(snapshot?.analiseIA)}
      generating={generating}
      onGenerate={handleGenerate}
      onAsk={(question) => void askQuestion(question)}
    />
  ) : null;

  const chatPanel = (
    <div className="h-[65vh] min-h-[480px]">
      <AnalysisChat
        messages={messages}
        generating={generating}
        error={analysisError}
        modelLabel={modelLabel}
        onSend={(text) => void askQuestion(text)}
        onRetry={handleRetry}
        onClear={handleClear}
      />
    </div>
  );

  return (
    <div className="space-y-5 pb-4">
      <PageHeader
        title="Análise Inteligente"
        description="Converse com a análise de IA sobre quantidades, alertas e reposição do seu estoque."
        secondaryActions={
          <Button variant="secondary" onClick={retryLoad} disabled={loading} aria-label="Atualizar dados">
            <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} aria-hidden="true" />
            Atualizar dados
          </Button>
        }
        overflowActions={[
          {
            label: "Copiar relatório",
            icon: <Copy className="h-4 w-4" aria-hidden="true" />,
            onClick: () => void copyReport(),
            disabled: !snapshot,
          },
          {
            label: "Exportar PDF / Imprimir",
            icon: <Printer className="h-4 w-4" aria-hidden="true" />,
            onClick: () => window.print(),
            disabled: !snapshot,
          },
        ]}
      />

      {loadError && (
        <div role="alert">
          <Card className="flex flex-wrap items-center justify-between gap-3 border-danger/30 p-4">
            <p className="flex items-center gap-2 text-sm text-danger">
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
        <div className="space-y-4" aria-label="Carregando análise" aria-live="polite">
          <div className="grid gap-4 lg:grid-cols-5">
            <Skeleton className="h-64 rounded-xl lg:col-span-2" />
            <Skeleton className="h-[65vh] min-h-[480px] rounded-xl lg:col-span-3" />
          </div>
        </div>
      ) : snapshot && indicators ? (
        <>
          <Tabs
            className="lg:hidden"
            items={[
              { id: "chat", label: "Chat" },
              { id: "context", label: "Resumo" },
            ]}
            value={mobileTab}
            onChange={setMobileTab}
          />

          <div className="grid gap-5 lg:grid-cols-5">
            <div className={mobileTab === "context" ? "lg:col-span-2" : "hidden lg:col-span-2 lg:block"}>
              {contextPanel}
            </div>
            <div className={mobileTab === "chat" ? "lg:col-span-3" : "hidden lg:col-span-3 lg:block"}>
              {chatPanel}
            </div>
          </div>

          <section aria-label="Dados detalhados" className="space-y-5">
            <h2 className="text-lg font-semibold text-ink">Dados detalhados</h2>
            <InventoryAnalysisCharts
              indicators={indicators}
              criticalPublications={snapshot.top10Criticas}
            />
            <InventoryPublicationsTable publications={snapshot.publicacoes} />
          </section>
        </>
      ) : (
        !loadError && (
          <Card className="p-8 text-center">
            <PackageSearch className="mx-auto h-8 w-8 text-ink-muted" aria-hidden="true" />
            <h2 className="mt-3 font-semibold text-ink">Análise indisponível</h2>
            <p className="mt-1 text-sm text-ink-muted">Atualize os dados para tentar novamente.</p>
            <Button className="mt-4" onClick={retryLoad}>
              Atualizar dados
            </Button>
          </Card>
        )
      )}
    </div>
  );
};
