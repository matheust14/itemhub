import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { Download, FileText, Printer, RefreshCw, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { generateInventoryPdf, saveOrSharePdf } from "@/lib/pdfReport.js";
import { listItems, subscribeItemsPage } from "@/services/items.js";
import { Badge, Button, Card, EmptyState, Input, TableSkeleton, useToast } from "@/shared/components";
import type { Item } from "@/shared/types";

// 3. Relatórios Estruturados com PDF & CSV
export const Reports: React.FC = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isGeneratingCSV, setIsGeneratingCSV] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursors, setPageCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([]);
  const [hasMore, setHasMore] = useState(false);
  const { showToast } = useToast();
  const device = useDevice();
  const { locations } = useTaxonomy();
  const { user } = useAuth();

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    return subscribeItemsPage(
      { namePrefix: debouncedSearch || undefined },
      50,
      cursor,
      (page) => {
        setItems(page.items);
        setLastVisible(page.lastVisible);
        setHasMore(page.hasMore);
        setLoading(false);
      },
      (error) => {
        console.error("Falha ao carregar o inventário do relatório:", error);
        setLoadError("Não foi possível carregar o inventário. Tente novamente.");
        setLoading(false);
      }
    );
  }, [cursor, debouncedSearch, refreshKey]);

  const filteredItems = items;

  const pageSummary = useMemo(() => {
    const units = filteredItems.reduce((sum, item) => sum + (item.quantity || 0), 0);
    const alerts = filteredItems.filter(
      (item) => item.status === "ESTOQUE_BAIXO" || item.status === "INDISPONIVEL"
    ).length;
    return { titles: filteredItems.length, units, alerts };
  }, [filteredItems]);

  const changePage = (direction: "next" | "previous") => {
    if (direction === "next" && lastVisible && hasMore) {
      setPageCursors((previous) => [...previous, lastVisible]);
      setCursor(lastVisible);
    } else if (direction === "previous") {
      const previous = pageCursors.slice(0, -1);
      setPageCursors(previous);
      setCursor(previous.length ? previous[previous.length - 1] : null);
    }
  };
  const handleGeneratePDF = async () => {
    if (items.length === 0 && !debouncedSearch) {
      showToast("Não existem dados disponíveis para gerar o relatório.", "warning");
      return;
    }

    setIsGeneratingPDF(true);
    try {
      const exportItems = await listItems({ namePrefix: debouncedSearch || undefined });
      if (exportItems.length === 0) {
        showToast("Nenhuma publicação corresponde aos filtros atuais.", "warning");
        return;
      }

      const generatedBy = user?.displayName || user?.email || "Usuário autenticado";
      const { fileName, doc } = await generateInventoryPdf({
        items: exportItems,
        resolveLocationName: (item) =>
          locations.find((l) => l.id === item.locationId)?.name || item.location?.name || "Geral",
        generatedBy,
        searchFilter: debouncedSearch || undefined,
      });

      await saveOrSharePdf({
        doc,
        fileName,
        shareTitle: "Relatório de Inventário",
        isCompact: device.isCompact,
      });
      showToast("Relatório PDF gerado com sucesso!", "success");
    } catch (error) {
      console.error(error);
      showToast("Erro ao gerar PDF.", "error");
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleExportCSV = async () => {
    setIsGeneratingCSV(true);
    try {
      const exportItems = await listItems({ namePrefix: debouncedSearch || undefined });
      if (exportItems.length === 0) {
        showToast("Nenhuma publicação corresponde aos filtros atuais.", "warning");
        return;
      }
      const escapeCsv = (value: string | number) => {
        const text = String(value).replace(/^[\u0000-\u0020]*[=+\-@]/, (prefix) => `'${prefix}`);
        return `"${text.replace(/"/g, '""')}"`;
      };
      const rows = [
        ["Código", "Nome", "Localização", "Quantidade", "Status"],
        ...exportItems.map((item) => [
          item.code,
          item.name,
          locations.find((location) => location.id === item.locationId)?.name ||
            item.location?.name ||
            "Geral",
          item.quantity,
          item.status,
        ]),
      ];
      const csv = `\uFEFF${rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n")}`;
      const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `inventario_publicacoes_${Date.now()}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      showToast("Arquivo CSV exportado!", "success");
    } catch (error) {
      console.error("Falha ao exportar CSV:", error);
      showToast("Não foi possível gerar o CSV.", "error");
    } finally {
      setIsGeneratingCSV(false);
    }
  };

  return (
    <Card className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
            <FileText className="w-4 h-4 text-primary-text" />
            Inventário do Salão do Reino
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Gere relatórios executivos em PDF ou planilhas CSV com os dados consolidados.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
            <RefreshCw className="w-3.5 h-3.5" />
            Atualizar
          </Button>
          <Button variant="accent" size="sm" onClick={handleGeneratePDF} isLoading={isGeneratingPDF}>
            <Printer className="w-3.5 h-3.5" />
            Gerar PDF
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => void handleExportCSV()}
            isLoading={isGeneratingCSV}
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Títulos nesta página
          </span>
          <span className="font-display text-lg font-bold text-ink tabular-nums">
            {pageSummary.titles.toLocaleString("pt-BR")}
          </span>
        </div>
        <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Exemplares somados
          </span>
          <span className="font-display text-lg font-bold text-ink tabular-nums">
            {pageSummary.units.toLocaleString("pt-BR")}
          </span>
        </div>
        <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Itens em alerta / zerados
          </span>
          <span
            className={`font-display text-lg font-bold tabular-nums ${pageSummary.alerts > 0 ? "text-warning" : "text-success"}`}
          >
            {pageSummary.alerts.toLocaleString("pt-BR")}
          </span>
        </div>
      </div>

      <div className="max-w-sm">
        <Input
          type="text"
          placeholder="Buscar pelo início do título..."
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Filtrar publicações do relatório"
          icon={<Search className="w-4 h-4" />}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setCursor(null);
            setPageCursors([]);
          }}
        />
      </div>

      {loading ? (
        <TableSkeleton rows={6} columns={5} />
      ) : loadError ? (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-6 text-center">
          <p className="text-sm text-danger font-medium">{loadError}</p>
          <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>
            Tentar novamente
          </Button>
        </div>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-5 h-5" />}
          title="Nenhuma publicação encontrada"
          description="Não há registros correspondentes ao filtro informado."
        />
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-line bg-surface-muted/40 p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sm text-ink">{item.name}</p>
                    <p className="font-mono text-xs text-ink-muted mt-0.5">{item.code}</p>
                  </div>
                  <span className="shrink-0 rounded-xl bg-surface px-2.5 py-1 border border-line text-xs font-bold text-ink tabular-nums">
                    {item.quantity.toLocaleString("pt-BR")} un
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-line">
                  <span className="text-xs text-ink-secondary">
                    {locations.find((location) => location.id === item.locationId)?.name ||
                      item.location?.name ||
                      "Geral"}
                  </span>
                  <Badge status={item.status} />
                </div>
              </div>
            ))}
          </div>

          <div className="hidden border border-line rounded-2xl overflow-hidden bg-surface md:block">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-surface-muted/70 text-[11px] uppercase tracking-wider text-ink-muted font-semibold border-b border-line">
                  <tr>
                    <th className="px-4 py-3">Símbolo</th>
                    <th className="px-4 py-3">Publicação</th>
                    <th className="px-4 py-3">Estante / Local</th>
                    <th className="px-4 py-3 text-right">Estoque</th>
                    <th className="px-4 py-3">Situação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line text-ink-secondary">
                  {filteredItems.map((i) => {
                    const locName =
                      locations.find((l) => l.id === i.locationId)?.name || i.location?.name || "Geral";
                    return (
                      <tr key={i.id} className="hover:bg-surface-muted/40 motion-fast">
                        <td className="px-4 py-3.5 font-mono font-semibold text-primary-text whitespace-nowrap">
                          {i.code}
                        </td>
                        <td className="px-4 py-3.5 font-medium text-ink">{i.name}</td>
                        <td className="px-4 py-3.5">{locName}</td>
                        <td className="px-4 py-3.5 text-right font-semibold text-ink tabular-nums">
                          {i.quantity.toLocaleString("pt-BR")}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge status={i.status} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-ink-secondary">
            <Button
              variant="outline"
              size="sm"
              disabled={pageCursors.length === 0}
              onClick={() => changePage("previous")}
            >
              Página anterior
            </Button>
            <span className="tabular-nums font-medium">Página {pageCursors.length + 1}</span>
            <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => changePage("next")}>
              Carregar mais
            </Button>
          </div>
        </>
      )}
    </Card>
  );
};
