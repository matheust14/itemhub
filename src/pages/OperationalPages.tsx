import React, { useState, useEffect, useMemo, useRef } from "react";
import { coreStore, StockMovement, AuditLog, Item } from "../services/api.js";
import {
  Card,
  Button,
  Input,
  Select,
  Badge,
  Attribution,
  Skeleton,
  TableSkeleton,
  EmptyState,
  UserByline,
  useConfirm,
  useToast
} from "../components/UI.js";
import {
  Layers,
  Plus,
  Tag,
  MapPin,
  FileText,
  Download,
  Printer,
  Edit2,
  Trash2,
  Check,
  X,
  Search,
  Filter,
  Users,
  ExternalLink,
  CalendarDays,
  RefreshCw,
  History
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useDevice, DeviceSwitch } from "../device/DeviceContext.js";
import { useAuth } from "../hooks/useAuth.js";
import { usePermission } from "@/core/security/usePermission.js";
import { useTaxonomy } from "../contexts/TaxonomyContext.js";
import { usePullToRefresh } from "../hooks/usePullToRefresh.js";
import { listItems, subscribeItemsPage, subscribeStockMovementsPage } from "../services/items.js";
import {
  getAllAuditLogs,
  getAuditLogsPage,
  getAuditSummary,
  getExistingAuditTargets,
  subscribeAuditLogsPage,
  type AuditLogFilters
} from "../services/audit.js";
import { generateAuditPdf, generateInventoryPdf, saveOrSharePdf } from "../lib/pdfReport.js";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { Link } from "react-router-dom";

// 1. Categorias & Localizações Integradas
export const CategoriesAndLocations: React.FC = () => {
  const { categories, locations, loading, error, retry } = useTaxonomy();
  const [newCat, setNewCat] = useState("");
  const [newLoc, setNewLoc] = useState("");
  const [savingAction, setSavingAction] = useState<string | null>(null);

  const [editingCat, setEditingCat] = useState<{ id: string; name: string } | null>(null);
  const [editingLoc, setEditingLoc] = useState<{ id: string; name: string } | null>(null);

  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const canManageTaxonomy = usePermission("manageTaxonomy");

  const handleAddCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCat.trim() || savingAction) return;
    setSavingAction("category");
    try {
      await coreStore.addCategory(newCat.trim());
      showToast(`Categoria "${newCat.trim()}" adicionada!`, "success");
      setNewCat("");
    } catch (err: any) {
      showToast(err.message || "Erro ao adicionar categoria.", "error");
    } finally {
      setSavingAction(null);
    }
  };

  const handleAddLoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLoc.trim() || savingAction) return;
    setSavingAction("location");
    try {
      await coreStore.addLocation(newLoc.trim());
      showToast(`Estante "${newLoc.trim()}" adicionada!`, "success");
      setNewLoc("");
    } catch (err: any) {
      showToast(err.message || "Erro ao adicionar localização.", "error");
    } finally {
      setSavingAction(null);
    }
  };

  const handleEditCat = async (id: string, name: string) => {
    if (savingAction) return;
    setSavingAction("edit-category");
    try {
      await coreStore.updateCategory(id, name);
      showToast("Categoria atualizada!", "success");
      setEditingCat(null);
    } catch (err: any) {
      showToast(err.message || "Erro ao editar categoria.", "error");
    } finally {
      setSavingAction(null);
    }
  };

  const handleEditLoc = async (id: string, name: string) => {
    if (savingAction) return;
    setSavingAction("edit-location");
    try {
      await coreStore.updateLocation(id, name);
      showToast("Localização atualizada!", "success");
      setEditingLoc(null);
    } catch (err: any) {
      showToast(err.message || "Erro ao editar localização.", "error");
    } finally {
      setSavingAction(null);
    }
  };

  const cancelEditCat = async () => {
    if (!editingCat) return;
    const originalName = categories.find((category) => category.id === editingCat.id)?.name;
    if (editingCat.name === originalName) {
      setEditingCat(null);
      return;
    }
    const accepted = await confirm({
      title: "Descartar alterações?",
      description: (
        <>
          As alterações não salvas da categoria{" "}
          <strong className="text-ink">{originalName || editingCat.name}</strong> serão perdidas.
        </>
      ),
      confirmText: "Descartar alterações",
      variant: "danger",
    });
    if (accepted) setEditingCat(null);
  };

  const cancelEditLoc = async () => {
    if (!editingLoc) return;
    const originalName = locations.find((location) => location.id === editingLoc.id)?.name;
    if (editingLoc.name === originalName) {
      setEditingLoc(null);
      return;
    }
    const accepted = await confirm({
      title: "Descartar alterações?",
      description: (
        <>
          As alterações não salvas da estante{" "}
          <strong className="text-ink">{originalName || editingLoc.name}</strong> serão perdidas.
        </>
      ),
      confirmText: "Descartar alterações",
      variant: "danger",
    });
    if (accepted) setEditingLoc(null);
  };

  const requestDeleteTaxonomy = async (type: "CAT" | "LOC", id: string, name: string) => {
    const label = type === "CAT" ? "categoria" : "estante";
    await confirm({
      title: `Excluir ${label}`,
      description: (
        <>
          A {label} <strong className="text-ink">{name}</strong> será removida permanentemente.
        </>
      ),
      confirmText: `Excluir ${label}`,
      variant: "danger",
      onConfirm: async () => {
        setSavingAction("delete");
        try {
          if (type === "CAT") {
            await coreStore.deleteCategory(id);
          } else {
            await coreStore.deleteLocation(id);
          }
          showToast(`${type === "CAT" ? "Categoria" : "Estante"} removida.`, "success");
        } finally {
          setSavingAction(null);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-xs text-danger"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card className="space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
              <Tag className="w-4 h-4 text-primary-text" />
              Categorias de publicações
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Classificação e organização das literaturas teocráticas.
            </p>
          </div>

          {canManageTaxonomy && (
            <form onSubmit={handleAddCat} className="flex gap-2">
              <Input
                placeholder="Nova categoria..."
                aria-label="Nova categoria"
                value={newCat}
                onChange={(e) => setNewCat(e.target.value)}
                disabled={savingAction !== null}
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="shrink-0 px-3.5"
                isLoading={savingAction === "category"}
                disabled={savingAction !== null && savingAction !== "category"}
                aria-label="Adicionar categoria"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </form>
          )}

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {loading && categories.length === 0 ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : categories.length === 0 ? (
              <EmptyState icon={<Tag className="w-5 h-5" />} title="Nenhuma categoria cadastrada" />
            ) : (
              categories.map((c) => (
                <div
                  key={c.id}
                  className="p-3 bg-surface-muted/50 rounded-xl border border-line text-xs flex justify-between items-center text-ink hover:bg-surface-muted motion-fast"
                >
                  {editingCat?.id === c.id ? (
                    <div className="flex items-center gap-2 w-full">
                      <input
                        className="bg-surface border border-line-strong rounded-lg px-2.5 py-1.5 flex-1 text-ink text-xs focus:outline-none focus:border-primary"
                        value={editingCat.name}
                        onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                        disabled={savingAction !== null}
                      />
                      <button
                        type="button"
                        disabled={savingAction !== null}
                        onClick={() => void handleEditCat(c.id, editingCat.name)}
                        aria-label="Salvar categoria"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-success hover:bg-success/10 disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={savingAction !== null}
                        onClick={() => void cancelEditCat()}
                        aria-label="Cancelar edição"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1 pr-2">
                        <span className="font-semibold text-sm text-ink block mb-1">{c.name}</span>
                        <Attribution
                          createdByName={c.createdByName}
                          createdAt={c.createdAt}
                          updatedByName={c.updatedByName}
                          updatedAt={c.updatedAt}
                        />
                      </div>
                      {canManageTaxonomy && (
                        <div className="flex gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={savingAction !== null}
                            onClick={() => setEditingCat({ id: c.id, name: c.name })}
                            aria-label={`Editar ${c.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-primary-text hover:bg-surface motion-fast disabled:opacity-50"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={savingAction !== null}
                            onClick={() => void requestDeleteTaxonomy("CAT", c.id, c.name)}
                            aria-label={`Excluir ${c.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-danger hover:bg-danger/10 motion-fast disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
              <MapPin className="w-4 h-4 text-accent" />
              Estantes / Localização física
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">Mapeamento físico do Salão do Reino.</p>
          </div>

          {canManageTaxonomy && (
            <form onSubmit={handleAddLoc} className="flex gap-2">
              <Input
                placeholder="Nova localização..."
                aria-label="Nova localização"
                value={newLoc}
                onChange={(e) => setNewLoc(e.target.value)}
                disabled={savingAction !== null}
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                className="shrink-0 px-3.5"
                isLoading={savingAction === "location"}
                disabled={savingAction !== null && savingAction !== "location"}
                aria-label="Adicionar localização"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </form>
          )}

          <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
            {loading && locations.length === 0 ? (
              <div className="space-y-2">
                <Skeleton className="h-14 w-full rounded-xl" />
                <Skeleton className="h-14 w-full rounded-xl" />
              </div>
            ) : locations.length === 0 ? (
              <EmptyState icon={<MapPin className="w-5 h-5" />} title="Nenhuma estante cadastrada" />
            ) : (
              locations.map((l) => (
                <div
                  key={l.id}
                  className="p-3 bg-surface-muted/50 rounded-xl border border-line text-xs flex justify-between items-center text-ink hover:bg-surface-muted motion-fast"
                >
                  {editingLoc?.id === l.id ? (
                    <div className="flex items-center gap-2 w-full">
                      <input
                        className="bg-surface border border-line-strong rounded-lg px-2.5 py-1.5 flex-1 text-ink text-xs focus:outline-none focus:border-primary"
                        value={editingLoc.name}
                        onChange={(e) => setEditingLoc({ ...editingLoc, name: e.target.value })}
                        disabled={savingAction !== null}
                      />
                      <button
                        type="button"
                        disabled={savingAction !== null}
                        onClick={() => void handleEditLoc(l.id, editingLoc.name)}
                        aria-label="Salvar estante"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-success hover:bg-success/10 disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={savingAction !== null}
                        onClick={() => void cancelEditLoc()}
                        aria-label="Cancelar edição"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1 pr-2">
                        <span className="font-semibold text-sm text-ink block mb-1">{l.name}</span>
                        <Attribution
                          createdByName={l.createdByName}
                          createdAt={l.createdAt}
                          updatedByName={l.updatedByName}
                          updatedAt={l.updatedAt}
                        />
                      </div>
                      {canManageTaxonomy && (
                        <div className="flex gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={savingAction !== null}
                            onClick={() => setEditingLoc({ id: l.id, name: l.name })}
                            aria-label={`Editar ${l.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-primary-text hover:bg-surface motion-fast disabled:opacity-50"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={savingAction !== null}
                            onClick={() => void requestDeleteTaxonomy("LOC", l.id, l.name)}
                            aria-label={`Excluir ${l.name}`}
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-danger hover:bg-danger/10 motion-fast disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </Card>

        {dialog}
      </div>
    </div>
  );
};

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
      (m.itemName || "").toLowerCase().includes(search.toLowerCase())
      || (m.reason || "").toLowerCase().includes(search.toLowerCase());
    const matchesType = selectedType ? m.type === selectedType : true;
    return matchesSearch && matchesType;
  });

  return (
    <div {...pullHandlers}>
      <Card className="space-y-5">
        <div className="flex flex-col lg:flex-row justify-between lg:items-center gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary-text" />
              Livro de registro de publicações
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Histórico detalhado de carrinhos, envios e reposições do estoque.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-2.5">
            <Button variant="outline" size="md" onClick={refreshPage} aria-label="Atualizar movimentações">
              <RefreshCw className="h-4 w-4" />
            </Button>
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
                  <article key={movement.id} className="rounded-2xl border border-line bg-surface-muted/40 p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-sm text-ink">
                          {movement.itemName || movement.item?.name}
                        </p>
                        <div className="text-xs text-ink-muted mt-0.5">
                          <UserByline userName={movement.userName || movement.user?.name} createdAt={movement.createdAt} />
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
                    <time dateTime={movement.createdAt} className="block text-[11px] text-ink-muted tabular-nums">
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
            <Button variant="outline" size="sm" disabled={pageCursors.length === 0} onClick={() => changePage("previous")}>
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
    const alerts = filteredItems.filter((item) => item.status === "ESTOQUE_BAIXO" || item.status === "INDISPONIVEL").length;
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
          locations.find((location) => location.id === item.locationId)?.name || item.location?.name || "Geral",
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
          <Button variant="primary" size="sm" onClick={() => void handleExportCSV()} isLoading={isGeneratingCSV}>
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">Títulos nesta página</span>
          <span className="font-display text-lg font-bold text-ink tabular-nums">{pageSummary.titles.toLocaleString("pt-BR")}</span>
        </div>
        <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">Exemplares somados</span>
          <span className="font-display text-lg font-bold text-ink tabular-nums">{pageSummary.units.toLocaleString("pt-BR")}</span>
        </div>
        <div className="rounded-xl border border-line bg-surface-muted/50 px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">Itens em alerta / zerados</span>
          <span className={`font-display text-lg font-bold tabular-nums ${pageSummary.alerts > 0 ? "text-warning" : "text-success"}`}>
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
              <div key={item.id} className="rounded-2xl border border-line bg-surface-muted/40 p-4 space-y-2.5">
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
                    {locations.find((location) => location.id === item.locationId)?.name || item.location?.name || "Geral"}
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
                    const locName = locations.find((l) => l.id === i.locationId)?.name || i.location?.name || "Geral";
                    return (
                      <tr key={i.id} className="hover:bg-surface-muted/40 motion-fast">
                        <td className="px-4 py-3.5 font-mono font-semibold text-primary-text whitespace-nowrap">{i.code}</td>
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
            <Button variant="outline" size="sm" disabled={pageCursors.length === 0} onClick={() => changePage("previous")}>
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

// 4. Logs de Auditoria para Admin
export const AdminLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [userFilter, setUserFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState<"ALL" | "TODAY" | "7" | "30" | "CUSTOM">("ALL");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [summary, setSummary] = useState<{ actionsToday: number; activeUsers: number; deletions: number } | null>(null);
  const [summaryRefresh, setSummaryRefresh] = useState(0);
  const [exporting, setExporting] = useState<"CSV" | "PDF" | null>(null);
  const [existingTargets, setExistingTargets] = useState<Set<string>>(new Set());
  const filterScope = useRef(0);
  const device = useDevice();
  const { showToast } = useToast();
  const { user } = useAuth();
  const canClearAudit = usePermission("clearAudit");
  const { confirm, dialog } = useConfirm();

  const filters = useMemo<AuditLogFilters>(() => {
    let from: Date | undefined;
    let to: Date | undefined;
    const now = new Date();
    if (periodFilter === "TODAY") {
      from = new Date(now);
      from.setHours(0, 0, 0, 0);
      to = new Date(from);
      to.setDate(to.getDate() + 1);
    } else if (periodFilter === "7" || periodFilter === "30") {
      from = new Date(now);
      from.setDate(from.getDate() - Number(periodFilter));
    } else if (periodFilter === "CUSTOM") {
      if (customStart) from = new Date(`${customStart}T00:00:00`);
      if (customEnd) {
        to = new Date(`${customEnd}T00:00:00`);
        to.setDate(to.getDate() + 1);
      }
    }
    return {
      action: actionFilter || undefined,
      entity: entityFilter || undefined,
      userId: userFilter || undefined,
      from,
      to,
    };
  }, [actionFilter, customEnd, customStart, entityFilter, periodFilter, userFilter]);

  const resetFilteredPage = () => {
    filterScope.current += 1;
    setLogs([]);
    setLastVisible(null);
    setHasMore(false);
    setExpandedLogId(null);
    setExistingTargets(new Set());
  };

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    return subscribeAuditLogsPage(
      50,
      filters,
      (page) => {
        setLogs(page.logs);
        setLastVisible(page.lastVisible);
        setHasMore(page.hasMore);
        setLoading(false);
        const currentScope = filterScope.current;
        void getExistingAuditTargets(page.logs)
          .then((targets) => {
            if (currentScope !== filterScope.current) return;
            setExistingTargets((previous) => new Set([...previous, ...targets]));
          })
          .catch((error) => {
            console.error("Falha ao verificar os destinos dos logs:", error);
            showToast("Não foi possível verificar os links dos registros.", "error");
          });
      },
      (error) => {
        console.error("Falha ao carregar a auditoria:", error);
        setLoadError("Não foi possível carregar a auditoria. Verifique suas permissões e tente novamente.");
        setLoading(false);
      }
    );
  }, [filters, refreshKey, showToast]);

  useEffect(() => {
    void getAuditSummary()
      .then(setSummary)
      .catch((error) => {
        console.error("Falha ao carregar os indicadores da auditoria:", error);
        showToast("Não foi possível carregar os indicadores da auditoria.", "error");
      });
  }, [showToast, summaryRefresh]);

  const searchFilteredLogs = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return logs;
    return logs.filter((log) =>
      [
        log.action,
        log.entity,
        log.details,
        log.userName,
        log.userRole,
        ...(log.changes || []).flatMap((change) => [change.field, change.before, change.after]),
      ].some((value) => String(value || "").toLocaleLowerCase("pt-BR").includes(term))
    );
  }, [logs, search]);

  const userOptions = useMemo(() => {
    const options = new Map<string, string>();
    logs.forEach((log) => {
      if (log.userId) options.set(log.userId, log.userName || "Usuário desconhecido");
    });
    if (userFilter && !options.has(userFilter)) options.set(userFilter, "Usuário selecionado");
    return [...options.entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR"));
  }, [logs, userFilter]);

  const exportLogs = async () => {
    const allLogs = await getAllAuditLogs(filters);
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return term
      ? allLogs.filter((log) =>
          [
            log.action,
            log.entity,
            log.details,
            log.userName,
            log.userRole,
            ...(log.changes || []).flatMap((change) => [change.field, change.before, change.after]),
          ].some((value) => String(value || "").toLocaleLowerCase("pt-BR").includes(term))
        )
      : allLogs;
  };

  const handleExportCSV = async () => {
    setExporting("CSV");
    try {
      const exportData = await exportLogs();
      if (exportData.length === 0) {
        showToast("Nenhum registro corresponde aos filtros atuais.", "warning");
        return;
      }
      const csvCell = (value: unknown) => {
        const text = String(value ?? "").replace(/^[\u0000-\u0020]*[=+\-@]/, (prefix) => `'${prefix}`);
        return `"${text.replace(/"/g, '""')}"`;
      };
      const rows = [
        ["Data", "Usuário", "Papel", "Ação", "Entidade", "ID da entidade", "Detalhes", "Alterações"].map(csvCell).join(","),
        ...exportData.map((log) =>
          [
            new Date(log.createdAt).toLocaleString("pt-BR"),
            log.userName,
            log.userRole,
            log.action,
            log.entity,
            log.entityId,
            log.details,
            JSON.stringify(log.changes || []),
          ]
            .map(csvCell)
            .join(",")
        ),
      ];
      const blob = new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `itemhub_auditoria_${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      await coreStore.recordAuditEvent("EXPORT", "AuditLog", `Exportou ${exportData.length} registros em CSV.`);
      setSummaryRefresh((value) => value + 1);
      showToast("Logs exportados em CSV!", "success");
    } catch (error) {
      console.error("Falha ao exportar os logs em CSV:", error);
      showToast(error instanceof Error ? error.message : "Não foi possível exportar os logs em CSV.", "error");
    } finally {
      setExporting(null);
    }
  };

  const handleExportPDF = async () => {
    setExporting("PDF");
    try {
      const exportData = await exportLogs();
      if (exportData.length === 0) {
        showToast("Nenhum registro corresponde aos filtros atuais.", "warning");
        return;
      }

      const activeFilters: string[] = [];
      if (periodFilter !== "ALL") activeFilters.push(`Período: ${periodFilter}`);
      if (actionFilter) activeFilters.push(`Ação: ${actionFilter}`);
      if (entityFilter) activeFilters.push(`Entidade: ${entityFilter}`);
      if (search.trim()) activeFilters.push(`Busca: "${search.trim()}"`);

      const { fileName, doc } = await generateAuditPdf({
        logs: exportData,
        generatedBy: user?.displayName || user?.email || "Administrador",
        filterSummary: activeFilters.length ? activeFilters.join(" · ") : undefined,
      });

      await saveOrSharePdf({
        doc,
        fileName,
        shareTitle: "Trilha de Auditoria",
        isCompact: device.isCompact,
      });
      await coreStore.recordAuditEvent("EXPORT", "AuditLog", `Exportou ${exportData.length} registros em PDF.`);
      setSummaryRefresh((value) => value + 1);
      showToast("Logs exportados em PDF!", "success");
    } catch (error) {
      console.error("Falha ao exportar os logs em PDF:", error);
      showToast(error instanceof Error ? error.message : "Não foi possível exportar os logs em PDF.", "error");
    } finally {
      setExporting(null);
    }
  };

  const handleClearLogs = async () => {
    await confirm({
      title: "Limpar a trilha de auditoria",
      description: "Esta ação remove permanentemente todos os registros de auditoria e não pode ser desfeita.",
      confirmText: "Limpar logs",
      variant: "danger",
      requiredText: "LIMPAR",
      onConfirm: async () => {
        await coreStore.clearAuditLogs();
        resetFilteredPage();
        setRefreshKey((key) => key + 1);
        setSummaryRefresh((value) => value + 1);
        showToast("Trilha de auditoria limpa.", "success");
      },
    });
  };

  const handleLoadMore = async () => {
    if (!lastVisible || !hasMore || loadingMore) return;
    const scope = filterScope.current;
    setLoadingMore(true);
    try {
      const page = await getAuditLogsPage(50, lastVisible, filters);
      if (scope !== filterScope.current) return;
      setLogs((previous) => [...previous, ...page.logs]);
      setLastVisible(page.lastVisible || lastVisible);
      setHasMore(page.hasMore);
      void getExistingAuditTargets(page.logs)
        .then((targets) => {
          if (scope === filterScope.current) {
            setExistingTargets((previous) => new Set([...previous, ...targets]));
          }
        })
        .catch((error) => {
          console.error("Falha ao verificar os destinos dos logs:", error);
          showToast("Não foi possível verificar os links dos registros.", "error");
        });
    } catch (error) {
      console.error("Falha ao carregar mais logs:", error);
      showToast(error instanceof Error ? error.message : "Não foi possível carregar mais registros.", "error");
    } finally {
      setLoadingMore(false);
    }
  };

  const filterControls = (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
      <Select
        aria-label="Filtrar por período"
        value={periodFilter}
        onChange={(event) => {
          resetFilteredPage();
          setPeriodFilter(event.target.value as typeof periodFilter);
        }}
      >
        <option value="ALL">Todo período</option>
        <option value="TODAY">Hoje</option>
        <option value="7">Últimos 7 dias</option>
        <option value="30">Últimos 30 dias</option>
        <option value="CUSTOM">Período personalizado</option>
      </Select>
      <Select
        aria-label="Filtrar por usuário"
        value={userFilter}
        onChange={(event) => {
          resetFilteredPage();
          setUserFilter(event.target.value);
        }}
      >
        <option value="">Todos os usuários</option>
        {userOptions.map(([uid, name]) => (
          <option key={uid} value={uid}>
            {name}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Filtrar por ação"
        value={actionFilter}
        onChange={(event) => {
          resetFilteredPage();
          setActionFilter(event.target.value);
        }}
      >
        <option value="">Todas as ações</option>
        {[
          "CREATE",
          "UPDATE",
          "DELETE",
          "STOCK_MOVEMENT",
          "ROLE_CHANGE",
          "BLOCK",
          "UNBLOCK",
          "USER_REMOVAL",
          "LOGIN",
          "LOGIN_REQUEST",
          "ACCESS_APPROVED",
          "ACCESS_REJECTED",
          "EXPORT",
          "RESET",
        ].map((action) => (
          <option key={action} value={action}>
            {action.replace(/_/g, " ")}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Filtrar por entidade"
        value={entityFilter}
        onChange={(event) => {
          resetFilteredPage();
          setEntityFilter(event.target.value);
        }}
      >
        <option value="">Todas as entidades</option>
        {["Item", "Categoria", "Estante", "User", "AccessRequest", "Sistema", "AuditLog"].map((entity) => (
          <option key={entity} value={entity}>
            {entity}
          </option>
        ))}
      </Select>
      {periodFilter === "CUSTOM" && (
        <div className="grid grid-cols-2 gap-2.5 sm:col-span-2 lg:col-span-4">
          <Input
            type="date"
            aria-label="Data inicial"
            value={customStart}
            onChange={(event) => {
              resetFilteredPage();
              setCustomStart(event.target.value);
            }}
          />
          <Input
            type="date"
            aria-label="Data final"
            value={customEnd}
            onChange={(event) => {
              resetFilteredPage();
              setCustomEnd(event.target.value);
            }}
          />
        </div>
      )}
    </div>
  );

  const renderLogCard = (log: AuditLog, compact: boolean) => {
    const actionTones: Record<string, string> = {
      CREATE: "border-success/25 bg-success/10 text-success",
      UPDATE: "border-warning/25 bg-warning/10 text-warning",
      DELETE: "border-danger/25 bg-danger/10 text-danger",
      STOCK_MOVEMENT: "border-primary/25 bg-primary/10 text-primary-text",
      ROLE_CHANGE: "border-accent/25 bg-accent/10 text-accent",
      BLOCK: "border-danger/25 bg-danger/10 text-danger",
      UNBLOCK: "border-success/25 bg-success/10 text-success",
      USER_REMOVAL: "border-danger/25 bg-danger/10 text-danger",
      LOGIN: "border-line bg-surface-muted text-ink-secondary",
      LOGIN_REQUEST: "border-primary/25 bg-primary/10 text-primary-text",
      ACCESS_APPROVED: "border-success/25 bg-success/10 text-success",
      ACCESS_REJECTED: "border-danger/25 bg-danger/10 text-danger",
      EXPORT: "border-accent/25 bg-accent/10 text-accent",
      RESET: "border-danger/25 bg-danger/10 text-danger",
    };
    const isExpanded = expandedLogId === log.id;
    const itemTargetExists = existingTargets.has(`Item:${log.entityId}`);
    const userTargetExists = existingTargets.has(`User:${log.entityId}`);

    return (
      <article
        key={log.id}
        className={`relative border border-line bg-surface-muted/40 hover:bg-surface-muted/70 motion-fast ${
          compact ? "rounded-xl p-3.5" : "rounded-2xl p-4"
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span
              className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                actionTones[log.action] || "border-line bg-surface text-ink-secondary"
              }`}
            >
              {log.action.replace(/_/g, " ")}
            </span>
            <h3 className="mt-2 text-xs font-semibold text-ink">{log.entity}</h3>
          </div>
          <time className="shrink-0 text-right text-[11px] text-ink-muted tabular-nums">
            {new Date(log.createdAt).toLocaleString("pt-BR")}
          </time>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{log.details}</p>

        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-2.5 text-[11px] text-ink-muted">
          <span className="font-medium text-ink-secondary">{log.userName || "Usuário desconhecido"}</span>
          <span>·</span>
          <span>{log.userRole || "—"}</span>
          {log.entityId && <span className="ml-auto font-mono text-ink-muted">{log.entityId}</span>}
        </div>

        {(itemTargetExists || userTargetExists) && (
          <div className="mt-2 flex gap-4">
            {itemTargetExists && (
              <Link
                to={`/items/${encodeURIComponent(log.entityId)}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
              >
                Abrir item <ExternalLink className="h-3 w-3" />
              </Link>
            )}
            {userTargetExists && (
              <Link
                to={`/admin/users?uid=${encodeURIComponent(log.entityId)}`}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
              >
                Abrir usuário <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </div>
        )}

        {!!log.changes?.length && (
          <div className="mt-2.5">
            <button
              type="button"
              className="text-xs font-medium text-primary-text hover:underline underline-offset-2"
              aria-expanded={isExpanded}
              onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
            >
              {isExpanded ? "Ocultar alterações" : `Ver ${log.changes.length} alterações`}
            </button>
            {isExpanded && (
              <ul className="mt-2 space-y-1 rounded-xl bg-surface border border-line p-3 text-xs">
                {log.changes.map((change, changeIndex) => (
                  <li key={`${log.id}-${change.field}-${changeIndex}`} className="text-ink-secondary">
                    <strong className="text-ink">{change.field}</strong>: {change.before || "—"} → {change.after || "—"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </article>
    );
  };

  return (
    <Card className="space-y-5">
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-ink">Trilha de auditoria</h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              Registro somente leitura das ações realizadas no ItemHub.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canClearAudit && (
              <Button variant="danger" size="sm" onClick={handleClearLogs}>
                <Trash2 className="w-3.5 h-3.5" />
                Limpar logs
              </Button>
            )}
            <Button variant="primary" size="sm" onClick={handleExportCSV} isLoading={exporting === "CSV"}>
              <Download className="w-3.5 h-3.5" /> CSV
            </Button>
            <Button variant="accent" size="sm" onClick={handleExportPDF} isLoading={exporting === "PDF"}>
              <Printer className="w-3.5 h-3.5" /> PDF
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Input
            aria-label="Buscar nos registros"
            placeholder="Buscar ação, usuário ou detalhe..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <DeviceSwitch
            mobile={
              <Button variant="outline" className="w-full" onClick={() => setIsFilterSheetOpen(true)}>
                <Filter className="h-4 w-4" /> Filtros
              </Button>
            }
            desktop={filterControls}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Ações hoje", value: summary?.actionsToday ?? "—", icon: CalendarDays, color: "text-primary-text bg-primary/10" },
          { label: "Usuários ativos", value: summary?.activeUsers ?? "—", icon: Users, color: "text-success bg-success/10" },
          { label: "Exclusões", value: summary?.deletions ?? "—", icon: Trash2, color: "text-danger bg-danger/10" },
        ].map((metric) => (
          <div key={metric.label} className="flex items-center gap-3 rounded-xl border border-line bg-surface-muted/50 p-3.5">
            <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${metric.color}`}>
              <metric.icon className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs text-ink-muted">{metric.label}</p>
              <p className="font-display text-base font-bold text-ink tabular-nums">{metric.value}</p>
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-24 w-full rounded-2xl" />
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-danger/30 bg-danger/5 p-6 text-center">
          <p className="text-sm text-danger font-medium">{loadError}</p>
          <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>
            Tentar novamente
          </Button>
        </div>
      ) : searchFilteredLogs.length === 0 ? (
        <EmptyState
          icon={<Filter className="w-5 h-5" />}
          title="Nenhum registro de auditoria encontrado"
          description="Ajuste o período ou os filtros selecionados."
        />
      ) : (
        <DeviceSwitch
          mobile={<div className="max-h-[55vh] space-y-2.5 overflow-y-auto pr-1">{searchFilteredLogs.map((log) => renderLogCard(log, true))}</div>}
          desktop={<div className="max-h-[65vh] space-y-3 overflow-y-auto pr-1">{searchFilteredLogs.map((log) => renderLogCard(log, false))}</div>}
        />
      )}

      {!loading && !loadError && hasMore && (
        <div className="flex justify-center border-t border-line pt-4">
          <Button variant="outline" onClick={handleLoadMore} isLoading={loadingMore} className="min-w-44">
            Carregar mais registros
          </Button>
        </div>
      )}

      <AnimatePresence>
        {isFilterSheetOpen && (
          <motion.div
            className="fixed inset-0 z-[60] flex items-end bg-slate-950/60 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsFilterSheetOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Filtros da auditoria"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] shadow-ih-lg"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="font-display text-sm font-bold text-ink">Filtrar auditoria</h3>
                <button
                  type="button"
                  aria-label="Fechar filtros"
                  onClick={() => setIsFilterSheetOpen(false)}
                  className="rounded-xl p-2 text-ink-muted hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterControls}
              <Button className="mt-4 w-full" onClick={() => setIsFilterSheetOpen(false)}>
                Aplicar filtros
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {dialog}
    </Card>
  );
};
