import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import {
  ArrowDownLeft,
  ArrowUpRight,
  History,
  Package,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

import { DeviceSwitch } from "@/device/DeviceContext.js";
import { usePullToRefresh } from "@/hooks/usePullToRefresh.js";
import {
  Button,
  EmptyState,
  PageHeader,
  SectionPanel,
  Select,
  TableSkeleton,
  UserByline,
} from "@/shared/components";
import { RefClockIcon, RefRefreshIcon, RefSearchIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { StockMovement } from "@/shared/types";

import { MovementsAnalytics } from "../components/MovementsAnalytics.js";
import { subscribeStockMovementsPage } from "../services/items.js";

const MOVEMENT_META: Record<
  StockMovement["type"],
  { label: string; icon: typeof ArrowDownLeft; badge: string; signed: (qty: number) => string }
> = {
  ENTRADA: {
    label: "Entrada",
    icon: ArrowDownLeft,
    badge: "border-success/25 bg-success/10 text-success",
    signed: (qty) => `+${qty.toLocaleString("pt-BR")}`,
  },
  SAIDA: {
    label: "Saída",
    icon: ArrowUpRight,
    badge: "border-danger/25 bg-danger/10 text-danger",
    signed: (qty) => `−${qty.toLocaleString("pt-BR")}`,
  },
  AJUSTE: {
    label: "Ajuste",
    icon: Package,
    badge: "border-warning/25 bg-warning/10 text-warning",
    signed: (qty) => qty.toLocaleString("pt-BR"),
  },
};

function MovementBadge({ type }: { type: StockMovement["type"] }) {
  const meta = MOVEMENT_META[type] ?? MOVEMENT_META.AJUSTE;
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.badge}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {meta.label}
    </span>
  );
}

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
        icon={RefClockIcon}
        accent={SECTION_TONES.movements.accent}
        title="Movimentações"
        description="Entradas, saídas e reposições de publicações."
        secondaryActions={
          <Button variant="outline" size="md" onClick={refreshPage} aria-label="Atualizar movimentações">
            <RefRefreshIcon size={17} strokeWidth={1.7} />
            Atualizar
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

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="ih-search flex-1">
          <RefSearchIcon size={17} aria-hidden="true" />
          <input
            type="text"
            placeholder="Buscar por publicação..."
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            aria-label="Buscar movimentações por publicação"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpar busca"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink motion-fast"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </label>
        <Select
          aria-label="Filtrar por tipo de operação"
          className="sm:w-52"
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

      <SectionPanel
        accent={SECTION_TONES.movements.accent}
        title="Livro de registro"
        className="!p-0"
      >
        <div className="space-y-5 p-4 sm:p-5">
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
              icon={History}
              title="Nenhum registro de movimentação"
              description="Ajuste os filtros ou registre uma entrada/saída nas publicações."
            />
          ) : (
            <DeviceSwitch
              mobile={
                <div className="ih-stagger space-y-3">
                  {filteredMovements.map((movement) => (
                    <article
                      key={movement.id}
                      className="rounded-[18px] border border-line bg-surface-muted/40 p-4 space-y-2.5"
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
                        <MovementBadge type={movement.type} />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs pt-2 border-t border-line">
                        <span className="text-ink-secondary">{movement.reason}</span>
                        <span
                          className={`font-mono font-bold text-sm tabular-nums ${
                            movement.type === "ENTRADA"
                              ? "text-success"
                              : movement.type === "SAIDA"
                                ? "text-danger"
                                : "text-warning"
                          }`}
                        >
                          {MOVEMENT_META[movement.type]?.signed(movement.quantity) ??
                            movement.quantity.toLocaleString("pt-BR")}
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
                <div className="overflow-x-auto border border-line rounded-[18px] bg-surface">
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
                            <MovementBadge type={m.type} />
                          </td>
                          <td
                            className={`px-4 py-3.5 text-right font-semibold tabular-nums ${
                              m.type === "ENTRADA"
                                ? "text-success"
                                : m.type === "SAIDA"
                                  ? "text-danger"
                                  : "text-warning"
                            }`}
                          >
                            {MOVEMENT_META[m.type]?.signed(m.quantity) ?? m.quantity.toLocaleString("pt-BR")}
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
        </div>
      </SectionPanel>
    </div>
  );
};
