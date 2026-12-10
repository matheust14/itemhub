import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { History, Layers, RefreshCw, Search } from "lucide-react";
import { useEffect, useState } from "react";

import { DeviceSwitch } from "@/device/DeviceContext.js";
import { usePullToRefresh } from "@/hooks/usePullToRefresh.js";
import { Button, Card, EmptyState, Input, PageHeader, Select, TableSkeleton, UserByline } from "@/shared/components";
import type { StockMovement } from "@/shared/types";

import { MovementsAnalytics } from "../components/MovementsAnalytics.js";
import { subscribeStockMovementsPage } from "../services/items.js";

// 2. Histórico Completo de Movimentações com Filtro
export const MovementsHistory: React.FC = () => {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<StockMovement["type"] | "">("");
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursors, setPageCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    return subscribeStockMovementsPage(
      50,
      cursor,
      (page, nextCursor, more) => {
        setMovements(page);
        setLastVisible(nextCursor);
        setHasMore(more);
        setLoading(false);
      },
      (error) => {
        console.error("Falha ao carregar o histórico de movimentações:", error);
        setLoadError("Não foi possível carregar as movimentações. Tente novamente.");
        setLoading(false);
      },
      selectedType || undefined
    );
  }, [cursor, refreshKey, selectedType]);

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
  const refreshPage = () => {
    setCursor(null);
    setPageCursors([]);
    setRefreshKey((key) => key + 1);
  };
  const pullHandlers = usePullToRefresh(refreshPage);

  const filteredMovements = movements.filter((m) => {
    const matchesSearch =
      (m.itemName || "").toLowerCase().includes(search.toLowerCase()) ||
      (m.reason || "").toLowerCase().includes(search.toLowerCase());
    const matchesType = selectedType ? m.type === selectedType : true;
    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-6" {...pullHandlers}>
      <PageHeader
        title="Movimentações de exemplares"
        description="Histórico detalhado de entradas, saídas e reposições de publicações."
        secondaryActions={
          <Button variant="outline" size="md" onClick={refreshPage} aria-label="Atualizar movimentações">
            <RefreshCw className="h-4 w-4" />
          </Button>
        }
      />

      <MovementsAnalytics
        movements={filteredMovements}
        loading={loading}
        selectedType={selectedType}
        onToggleType={(type) => {
          setSelectedType(type);
          setCursor(null);
          setPageCursors([]);
        }}
      />

      <Card className="space-y-5">
        <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4">
          <div>
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary-text" />
              Livro de registro
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Filtre por publicação ou tipo de operação.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
            <div className="sm:w-56">
              <Input
                type="text"
                placeholder="Buscar por publicação..."
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                aria-label="Buscar movimentações por publicação"
                icon={<Search className="w-4 h-4" />}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="sm:w-48">
              <Select
                aria-label="Filtrar por tipo de operação"
                value={selectedType}
                onChange={(e) => {
                  setSelectedType(e.target.value as StockMovement["type"] | "");
                  setCursor(null);
                  setPageCursors([]);
                }}
              >
                <option value="">Todas as operações</option>
                <option value="ENTRADA">Entrada</option>
                <option value="SAIDA">Saída</option>
                <option value="AJUSTE">Ajuste</option>
              </Select>
            </div>
          </div>
        </div>

        {loading ? (
          <TableSkeleton rows={6} columns={6} />
        ) : loadError ? (
          <div className="rounded-xl border border-danger/30 bg-danger/5 p-6 text-center">
            <p className="text-sm text-danger font-medium">{loadError}</p>
            <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>
              Tentar novamente
            </Button>
          </div>
        ) : filteredMovements.length === 0 ? (
          <EmptyState
            icon={<History className="w-5 h-5" />}
            title="Nenhum registro de movimentação"
            description="Ajuste os filtros ou registre uma entrada/saída nas publicações."
          />
        ) : (
          <DeviceSwitch
            mobile={
              <div className="space-y-3">
                {filteredMovements.map((movement) => (
                  <article
                    key={movement.id}
                    className="rounded-2xl border border-line bg-surface-muted/40 p-4 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-sm text-ink">
                          {movement.itemName || movement.item?.name}
                        </p>
                        <div className="text-xs text-ink-muted mt-0.5">
                          <UserByline
                            userName={movement.userName || movement.user?.name}
                            createdAt={movement.createdAt}
                          />
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                          movement.type === "ENTRADA"
                            ? "border-success/25 bg-success/10 text-success"
                            : movement.type === "SAIDA"
                              ? "border-danger/25 bg-danger/10 text-danger"
                              : "border-warning/25 bg-warning/10 text-warning"
                        }`}
                      >
                        {movement.type}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-line">
                      <span className="text-ink-secondary">{movement.reason}</span>
                      <span className="font-mono font-bold text-ink text-sm tabular-nums">
                        {movement.quantity.toLocaleString("pt-BR")}
                      </span>
                    </div>
                    <time
                      dateTime={movement.createdAt}
                      className="block text-[11px] text-ink-muted tabular-nums"
                    >
                      {new Date(movement.createdAt).toLocaleString("pt-BR")}
                    </time>
                  </article>
                ))}
              </div>
            }
            desktop={
              <div className="overflow-x-auto border border-line rounded-2xl bg-surface">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-surface-muted/70 text-[11px] uppercase tracking-wider text-ink-muted border-b border-line font-semibold">
                    <tr>
                      <th className="px-4 py-3">Data / Hora</th>
                      <th className="px-4 py-3">Publicação</th>
                      <th className="px-4 py-3">Operação</th>
                      <th className="px-4 py-3 text-right">Quantidade</th>
                      <th className="px-4 py-3">Responsável</th>
                      <th className="px-4 py-3">Observação</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line text-ink-secondary">
                    {filteredMovements.map((m) => (
                      <tr key={m.id} className="hover:bg-surface-muted/40 motion-fast">
                        <td className="px-4 py-3.5 font-mono text-[11px] text-ink-muted whitespace-nowrap tabular-nums">
                          {new Date(m.createdAt).toLocaleString("pt-BR")}
                        </td>
                        <td className="px-4 py-3.5 font-semibold text-ink">{m.itemName || m.item?.name}</td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
                              m.type === "ENTRADA"
                                ? "bg-success/10 text-success border-success/20"
                                : m.type === "SAIDA"
                                  ? "bg-danger/10 text-danger border-danger/20"
                                  : "bg-warning/10 text-warning border-warning/20"
                            }`}
                          >
                            {m.type}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right font-semibold text-ink tabular-nums">
                          {m.quantity.toLocaleString("pt-BR")}
                        </td>
                        <td className="px-4 py-3.5">
                          <UserByline userName={m.userName || m.user?.name} createdAt={m.createdAt} />
                        </td>
                        <td className="px-4 py-3.5">{m.reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            }
          />
        )}

        {!loading && !loadError && (
          <div className="flex items-center justify-between pt-2 text-xs text-ink-secondary">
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
        )}
      </Card>
    </div>
  );
};
