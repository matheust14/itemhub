import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { ClipboardList, Download, FileText, Printer, RefreshCw, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { useDevice } from "@/device/DeviceContext.js";
import { subscribeItemsPage } from "@/features/items";
import { useAuth } from "@/hooks/useAuth.js";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  SectionCardHeader,
  TableSkeleton,
} from "@/shared/components";
import type { Item } from "@/shared/types";

import { ReportsAnalytics } from "../components/ReportsAnalytics.js";
import { useReportExports } from "../hooks/useReportExports.js";

// 3. Relatórios Estruturados com PDF & CSV
export const Reports: React.FC = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursors, setPageCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([]);
  const [hasMore, setHasMore] = useState(false);
  const device = useDevice();
  const { locations } = useTaxonomy();
  const { user } = useAuth();
  const { isGeneratingPDF, isGeneratingCSV, handleGeneratePDF, handleExportCSV, confirmDialog } =
    useReportExports({
      searchTerm: debouncedSearch,
      hasPageItems: items.length > 0,
      locations,
      generatedBy: user?.displayName || user?.email || "Usuário autenticado",
      isCompact: device.isCompact,
    });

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
  return (
    <div className="space-y-6">
      <PageHeader
        icon={FileText}
        title="Relatórios & Inventário"
        description="Gere relatórios executivos em PDF ou planilhas CSV com os dados consolidados."
        secondaryActions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setRefreshKey((key) => key + 1)}>
              <RefreshCw className="w-3.5 h-3.5" />
              Atualizar
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void handleExportCSV()}
              isLoading={isGeneratingCSV}
            >
              <Download className="w-3.5 h-3.5" />
              Exportar CSV
            </Button>
          </div>
        }
        primaryAction={
          <Button variant="primary" size="sm" onClick={handleGeneratePDF} isLoading={isGeneratingPDF}>
            <Printer className="w-3.5 h-3.5" />
            Gerar PDF
          </Button>
        }
      />

      <ReportsAnalytics items={filteredItems} locations={locations} loading={loading} />

      <Card className="!p-0">
        <SectionCardHeader
          icon={ClipboardList}
          title="Prévia do inventário"
          description="Publicações que serão incluídas nos relatórios exportados."
          action={
            <div className="w-full sm:w-72">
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
          }
        />
        <div className="space-y-5 p-5 sm:p-6">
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
              icon={FileText}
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
                        <th className="px-4 py-3 text-right">Quantidade em estoque</th>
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
        </div>
      </Card>
      {confirmDialog}
    </div>
  );
};
