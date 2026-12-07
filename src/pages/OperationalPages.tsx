import React, { useState, useEffect, useMemo, useRef } from "react";
import { coreStore, StockMovement, AuditLog, Item } from "../services/api.js";
import { Card, Button, Input, Attribution, Skeleton, UserByline, useConfirm, useToast } from "../components/UI.js";
import { Layers, Plus, Tag, MapPin, FileText, Download, Printer, Edit2, Trash2, Check, X, Search, Filter, Users, ExternalLink, CalendarDays, RefreshCw } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useDevice } from "../device/DeviceContext.js";
import { DeviceSwitch } from "../device/DeviceContext.js";
import { useAuth } from "../hooks/useAuth.js";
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
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { Link } from "react-router-dom";

// 1. Categorias & Localizações Integradas
export const CategoriesAndLocations: React.FC = () => {
  const { categories, locations, loading, error, retry } = useTaxonomy();
  const [newCat, setNewCat] = useState("");
  const [newLoc, setNewLoc] = useState("");
  const [savingAction, setSavingAction] = useState<string | null>(null);

  const [editingCat, setEditingCat] = useState<{id: string, name: string} | null>(null);
  const [editingLoc, setEditingLoc] = useState<{id: string, name: string} | null>(null);

  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const { role } = useAuth();
  const canManageTaxonomy = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(role);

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
      description: <>As alterações não salvas da categoria <strong className="text-white">{originalName || editingCat.name}</strong> serão perdidas.</>,
      confirmText: "Descartar alterações",
      variant: "danger"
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
      description: <>As alterações não salvas da estante <strong className="text-white">{originalName || editingLoc.name}</strong> serão perdidas.</>,
      confirmText: "Descartar alterações",
      variant: "danger"
    });
    if (accepted) setEditingLoc(null);
  };

  const requestDeleteTaxonomy = async (type: "CAT" | "LOC", id: string, name: string) => {
    const label = type === "CAT" ? "categoria" : "estante";
    await confirm({
      title: `Excluir ${label}`,
      description: <>A {label} <strong className="text-white">{name}</strong> será removida permanentemente.</>,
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
      }
    });
  };

  return (
    <div className="space-y-4">
      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-xs text-red-300">
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={retry}>Tentar novamente</Button>
        </div>
      )}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* Categorias */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-gray-100 flex items-center gap-2">
            <Tag className="w-4 h-4 text-primary-500" />
            Categorias de Publicações
          </h2>
          <p className="text-xs text-gray-400">Classificação e organização das literaturas teocráticas.</p>
        </div>

        {canManageTaxonomy && (
          <form onSubmit={handleAddCat} className="flex gap-2">
            <Input placeholder="Nova categoria..." value={newCat} onChange={(e) => setNewCat(e.target.value)} disabled={savingAction !== null} />
            <Button type="submit" variant="primary" size="sm" className="p-2.5 shrink-0" isLoading={savingAction === "category"} disabled={savingAction !== null && savingAction !== "category"}><Plus className="w-4 h-4" /></Button>
          </form>
        )}

        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-2 custom-scrollbar">
          {loading && categories.length === 0 ? <Skeleton className="h-16 w-full" /> : categories.length === 0 ? (
            <p className="py-4 text-center text-xs text-gray-500">Nenhuma categoria cadastrada.</p>
          ) : categories.map(c => (
            <div key={c.id} className="p-2.5 bg-dark-900/40 rounded-xl border border-dark-700/60 text-xs flex justify-between items-center text-gray-200 hover:bg-dark-900/60 transition-colors">
              {editingCat?.id === c.id ? (
                <div className="flex items-center gap-2 w-full">
                  <input
                    className="bg-dark-900 border border-dark-600 rounded-lg px-2.5 py-1 flex-1 text-white text-xs focus:outline-none focus:border-primary-500"
                    value={editingCat.name}
                    onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                    disabled={savingAction !== null}
                  />
                  <button type="button" disabled={savingAction !== null} onClick={() => void handleEditCat(c.id, editingCat.name)} className="text-green-400 hover:text-green-300 p-1 disabled:opacity-50"><Check className="w-4 h-4" /></button>
                  <button type="button" disabled={savingAction !== null} onClick={() => void cancelEditCat()} className="text-red-400 hover:text-red-300 p-1 disabled:opacity-50"><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <span className="font-medium">{c.name}</span>
                    <Attribution
                      createdByName={c.createdByName}
                      createdAt={c.createdAt}
                      updatedByName={c.updatedByName}
                      updatedAt={c.updatedAt}
                    />
                  </div>
                  {canManageTaxonomy && <div className="flex gap-1">
                    <button type="button" disabled={savingAction !== null} onClick={() => setEditingCat({ id: c.id, name: c.name })} className="p-1 text-gray-400 hover:text-primary-400 disabled:opacity-50"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button type="button" disabled={savingAction !== null} onClick={() => void requestDeleteTaxonomy("CAT", c.id, c.name)} className="p-1 text-gray-400 hover:text-red-400 disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>}
                </>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Localizações */}
      <Card className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-gray-100 flex items-center gap-2">
            <MapPin className="w-4 h-4 text-accent-blue" />
            Estantes / Localização Física
          </h2>
          <p className="text-xs text-gray-400">Mapeamento físico do Salão do Reino.</p>
        </div>

        {canManageTaxonomy && (
          <form onSubmit={handleAddLoc} className="flex gap-2">
            <Input placeholder="Nova localização..." value={newLoc} onChange={(e) => setNewLoc(e.target.value)} disabled={savingAction !== null} />
            <Button type="submit" variant="primary" size="sm" className="p-2.5 shrink-0" isLoading={savingAction === "location"} disabled={savingAction !== null && savingAction !== "location"}><Plus className="w-4 h-4" /></Button>
          </form>
        )}

        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-2 custom-scrollbar">
          {loading && locations.length === 0 ? <Skeleton className="h-16 w-full" /> : locations.length === 0 ? (
            <p className="py-4 text-center text-xs text-gray-500">Nenhuma estante cadastrada.</p>
          ) : locations.map(l => (
            <div key={l.id} className="p-2.5 bg-dark-900/40 rounded-xl border border-dark-700/60 text-xs flex justify-between items-center text-gray-200 hover:bg-dark-900/60 transition-colors">
              {editingLoc?.id === l.id ? (
                <div className="flex items-center gap-2 w-full">
                  <input
                    className="bg-dark-900 border border-dark-600 rounded-lg px-2.5 py-1 flex-1 text-white text-xs focus:outline-none focus:border-primary-500"
                    value={editingLoc.name}
                    onChange={(e) => setEditingLoc({ ...editingLoc, name: e.target.value })}
                    disabled={savingAction !== null}
                  />
                  <button type="button" disabled={savingAction !== null} onClick={() => void handleEditLoc(l.id, editingLoc.name)} className="text-green-400 hover:text-green-300 p-1 disabled:opacity-50"><Check className="w-4 h-4" /></button>
                  <button type="button" disabled={savingAction !== null} onClick={() => void cancelEditLoc()} className="text-red-400 hover:text-red-300 p-1 disabled:opacity-50"><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <>
                  <div className="min-w-0 flex-1">
                    <span className="font-medium">{l.name}</span>
                    <Attribution
                      createdByName={l.createdByName}
                      createdAt={l.createdAt}
                      updatedByName={l.updatedByName}
                      updatedAt={l.updatedAt}
                    />
                  </div>
                  {canManageTaxonomy && <div className="flex gap-1">
                    <button type="button" disabled={savingAction !== null} onClick={() => setEditingLoc({ id: l.id, name: l.name })} className="p-1 text-gray-400 hover:text-accent-blue disabled:opacity-50"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button type="button" disabled={savingAction !== null} onClick={() => void requestDeleteTaxonomy("LOC", l.id, l.name)} className="p-1 text-gray-400 hover:text-red-400 disabled:opacity-50"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>}
                </>
              )}
            </div>
          ))}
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
    return subscribeStockMovementsPage(50, cursor, (page, nextCursor, more) => {
      setMovements(page);
      setLastVisible(nextCursor);
      setHasMore(more);
      setLoading(false);
    }, (error) => {
      console.error("Falha ao carregar o histórico de movimentações:", error);
      setLoadError("Não foi possível carregar as movimentações. Tente novamente.");
      setLoading(false);
    }, selectedType || undefined);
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

  const filteredMovements = movements.filter(m => {
    const matchesSearch = (m.itemName || "").toLowerCase().includes(search.toLowerCase()) ||
                          (m.reason || "").toLowerCase().includes(search.toLowerCase());
    const matchesType = selectedType ? m.type === selectedType : true;
    return matchesSearch && matchesType;
  });

  return (
    <div {...pullHandlers}>
    <Card className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-sm font-bold text-gray-100 flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary-500" />
            Livro de Registro de Publicações (Saídas e Entradas)
          </h2>
          <p className="text-xs text-gray-400">Histórico detalhado de carrinhos, envios e reposições do estoque.</p>
        </div>

        {/* Filtros */}
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={refreshPage} aria-label="Atualizar movimentações">
            <RefreshCw className="h-4 w-4" />
          </Button>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Buscar por publicação..."
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              className="bg-dark-900 border border-dark-600 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary-500"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="bg-dark-900 border border-dark-600 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-primary-500 cursor-pointer"
            value={selectedType}
            onChange={(e) => {
              setSelectedType(e.target.value as StockMovement["type"] | "");
              setCursor(null);
              setPageCursors([]);
            }}
          >
            <option value="">Todas as Operações</option>
            <option value="ENTRADA">Entrada</option>
            <option value="SAIDA">Saída</option>
            <option value="AJUSTE">Ajuste</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
      ) : loadError ? (
        <div className="rounded-xl border border-red-500/30 p-6 text-center">
          <p className="text-sm text-red-300">{loadError}</p>
          <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>Tentar novamente</Button>
        </div>
      ) : (
      <DeviceSwitch
        mobile={
          <div className="space-y-2">
            {filteredMovements.length === 0 ? (
              <p className="p-8 text-center text-sm text-gray-500">Nenhum registro de movimentação localizado.</p>
            ) : filteredMovements.map((movement) => (
              <article key={movement.id} className="rounded-xl border border-dark-700 bg-dark-900/50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-gray-100">{movement.itemName || movement.item?.name}</p>
                    <UserByline userName={movement.userName || movement.user?.name} createdAt={movement.createdAt} />
                  </div>
                  <span className={`shrink-0 rounded-lg border px-2 py-1 text-[10px] font-bold ${
                    movement.type === "ENTRADA" ? "border-green-500/20 bg-green-500/10 text-green-400" :
                    movement.type === "SAIDA" ? "border-red-500/20 bg-red-500/10 text-red-400" :
                    "border-yellow-500/20 bg-yellow-500/10 text-yellow-400"
                  }`}>{movement.type}</span>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2 text-xs">
                  <span className="text-gray-400">{movement.reason}</span>
                  <span className="font-mono font-bold text-white">{movement.quantity}</span>
                </div>
                <time dateTime={movement.createdAt} className="mt-2 block text-[10px] text-gray-500">
                  {new Date(movement.createdAt).toLocaleString("pt-BR")}
                </time>
              </article>
            ))}
          </div>
        }
        desktop={<div className="overflow-x-auto border border-dark-700/80 rounded-xl shadow-inner">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-dark-900/80 text-gray-400 border-b border-dark-700 font-semibold">
              <th className="p-3">Data / Hora</th>
              <th className="p-3">Publicação</th>
              <th className="p-3">Operação</th>
              <th className="p-3">Quantidade</th>
              <th className="p-3">Servo Responsável</th>
              <th className="p-3">Justificativa / Observação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dark-700/50 text-gray-300">
            {filteredMovements.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-gray-500 italic">Nenhum registro de saída ou entrada localizado.</td>
              </tr>
            ) : (
              filteredMovements.map(m => (
                <tr key={m.id} className="hover:bg-dark-700/20 transition-colors">
                  <td className="p-3 font-mono text-[10px] text-gray-500">
                    {new Date(m.createdAt).toLocaleString('pt-BR')}
                  </td>
                  <td className="p-3 font-semibold text-gray-100">{m.itemName || m.item?.name}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      m.type === 'ENTRADA' ? 'bg-green-500/10 text-green-400 border border-green-500/20' :
                      m.type === 'SAIDA' ? 'bg-red-500/10 text-red-400 border border-red-500/20' :
                      'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                    }`}>
                      {m.type}
                    </span>
                  </td>
                  <td className="p-3 font-mono font-bold text-gray-200">{m.quantity}</td>
                  <td className="p-3 text-gray-400">
                    <UserByline userName={m.userName || m.user?.name} createdAt={m.createdAt} />
                  </td>
                  <td className="p-3 text-gray-400">{m.reason}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>}
      />
      )}
      {!loading && !loadError && (
        <div className="flex items-center justify-between text-xs text-gray-400">
          <Button variant="outline" size="sm" disabled={pageCursors.length === 0} onClick={() => changePage("previous")}>Página anterior</Button>
          <span>Página {pageCursors.length + 1}</span>
          <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => changePage("next")}>Carregar mais</Button>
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

  const handleGeneratePDF = async () => {
    if (items.length === 0 && !debouncedSearch) {
      showToast("Não existem dados disponíveis para gerar o relatório.", "warning");
      return;
    }

    setIsGeneratingPDF(true);
    try {
      const [exportItems, { default: jsPDF }, { default: autoTable }] = await Promise.all([
        listItems({ namePrefix: debouncedSearch || undefined }),
        import("jspdf"),
        import("jspdf-autotable")
      ]);
      if (exportItems.length === 0) {
        showToast("Nenhuma publicação corresponde aos filtros atuais.", "warning");
        return;
      }
      const doc = new jsPDF();
      const now = new Date();
      const dateStr = now.toLocaleDateString('pt-BR');
      const timeStr = now.toLocaleTimeString('pt-BR');

      doc.setFillColor(0, 31, 63);
      doc.rect(0, 0, 210, 40, 'F');

      const drawLogo = (x: number, y: number, s: number) => {
        doc.setFillColor(0, 224, 255);
        doc.path([{ op: 'm', c: [x + s * 0.5, y + s * 0.25] }, { op: 'l', c: [x + s * 0.72, y + s * 0.38] }, { op: 'l', c: [x + s * 0.5, y + s * 0.51] }, { op: 'l', c: [x + s * 0.28, y + s * 0.38] }, { op: 'h' }], 'F');
        doc.setFillColor(0, 102, 255);
        doc.path([{ op: 'm', c: [x + s * 0.28, y + s * 0.38] }, { op: 'l', c: [x + s * 0.5, y + s * 0.51] }, { op: 'l', c: [x + s * 0.5, y + s * 0.77] }, { op: 'l', c: [x + s * 0.28, y + s * 0.64] }, { op: 'h' }], 'F');
        doc.setFillColor(0, 82, 204);
        doc.path([{ op: 'm', c: [x + s * 0.72, y + s * 0.38] }, { op: 'l', c: [x + s * 0.5, y + s * 0.51] }, { op: 'l', c: [x + s * 0.5, y + s * 0.77] }, { op: 'l', c: [x + s * 0.72, y + s * 0.64] }, { op: 'h' }], 'F');
        doc.setDrawColor(255, 255, 255); doc.setLineWidth(0.8);
        doc.line(x + s * 0.55, y + s * 0.62, x + s * 0.62, y + s * 0.68);
        doc.line(x + s * 0.62, y + s * 0.68, x + s * 0.72, y + s * 0.55);
      };
      drawLogo(12, 5, 25);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont("helvetica", "bold");
      doc.text("ITEMHUB", 40, 20);

      doc.setFontSize(10);
      doc.setFont("helvetica", "normal");
      doc.text("INVENTÁRIO DE PUBLICAÇÕES", 40, 26);
      doc.text("Congregação Local - SR", 40, 31);

      doc.setFontSize(8);
      doc.text(`Emissão: ${dateStr}`, 160, 15);
      doc.text(`Hora: ${timeStr}`, 160, 19);

      const tableData = exportItems.map(i => {
        const locName = locations.find(l => l.id === i.locationId)?.name || i.location?.name || "Geral";
        return [
          i.code,
          i.name,
          locName,
          i.quantity.toString(),
          i.status.replace('_', ' ')
        ];
      });

      autoTable(doc, {
        startY: 50,
        head: [['Símbolo', 'Título da Publicação', 'Estante / Local', 'Qtd', 'Situação']],
        body: tableData,
        theme: 'grid',
        headStyles: { fillColor: [5, 8, 18], textColor: 255, fontSize: 10, fontStyle: 'bold', halign: 'center' },
        styles: { fontSize: 9, cellPadding: 4, textColor: [40, 40, 40] },
        columnStyles: { 0: { cellWidth: 25, fontStyle: 'bold', halign: 'center' }, 3: { cellWidth: 20, halign: 'center', fontStyle: 'bold' } },
        alternateRowStyles: { fillColor: [245, 250, 255] }
      });

      const fileName = `ITEMHUB-Relatorio-${now.toISOString().split('T')[0]}.pdf`;

      // Celular/tablet: abre a folha de compartilhamento do sistema quando o navegador suporta
      // arquivos (Web Share API); caso contrário, e no desktop, baixa o PDF normalmente.
      const pdfFile = new File([doc.output("blob")], fileName, { type: "application/pdf" });
      if (device.isCompact && typeof navigator.canShare === "function" && navigator.canShare({ files: [pdfFile] })) {
        try {
          await navigator.share({ title: "Relatório de Inventário", files: [pdfFile] });
        } catch (shareError) {
          if ((shareError as DOMException).name !== "AbortError") doc.save(fileName);
        }
      } else {
        doc.save(fileName);
      }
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
      const escapeCsv = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`;
      const rows = [
        ["Código", "Nome", "Localização", "Quantidade", "Status"],
        ...exportItems.map((item) => [
          item.code,
          item.name,
          locations.find((location) => location.id === item.locationId)?.name || item.location?.name || "Geral",
          item.quantity,
          item.status
        ])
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
          <h2 className="text-sm font-bold text-gray-100 flex items-center gap-2">
            <FileText className="w-4 h-4 text-accent-blue" />
            Inventário do Salão do Reino
          </h2>
          <p className="text-xs text-gray-400">Gere relatórios impressos ou digitais de estoque.</p>
        </div>

        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => setRefreshKey((key) => key + 1)} className="text-xs">Atualizar</Button>
          <Button variant="accent" size="sm" onClick={handleGeneratePDF} className="gap-2 text-xs" isLoading={isGeneratingPDF}>
            <Printer className="w-3.5 h-3.5" />
            Gerar PDF
          </Button>
          <Button variant="primary" size="sm" onClick={() => void handleExportCSV()} className="gap-2 text-xs" isLoading={isGeneratingCSV}>
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-2.5" />
        <input
          type="text"
          placeholder="Buscar pelo início do título..."
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          className="w-full bg-dark-900 border border-dark-600 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary-500"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <div className="space-y-2" aria-label="Carregando publicações">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-red-500/30 p-6 text-center">
          <p className="text-sm text-red-300">{loadError}</p>
          <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>Tentar novamente</Button>
        </div>
      ) : (
      <>
      <div className="space-y-2 md:hidden">
        {filteredItems.length === 0 ? (
          <p className="p-8 text-center text-sm text-gray-500">Nenhuma publicação cadastrada.</p>
        ) : filteredItems.map((item) => (
          <div key={item.id} className="rounded-xl border border-dark-700 bg-dark-900/50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-semibold text-gray-100">{item.name}</p>
                <p className="font-mono text-xs text-gray-500">{item.code}</p>
                <p className="mt-2 text-xs text-gray-400">{locations.find((location) => location.id === item.locationId)?.name || item.location?.name || "Geral"}</p>
              </div>
              <span className="shrink-0 rounded-full bg-dark-700 px-2 py-1 text-xs font-bold text-white">{item.quantity}</span>
            </div>
            <p className="mt-3 text-xs text-gray-400">{item.status.replace("_", " ")}</p>
          </div>
        ))}
      </div>
      <div className="hidden border border-dark-700 rounded-xl overflow-hidden shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-dark-900/60 text-gray-400 font-semibold border-b border-dark-700">
              <tr>
                <th className="p-3.5">Símbolo</th>
                <th className="p-3.5">Publicação</th>
                <th className="p-3.5">Estante/Local</th>
                <th className="p-3.5 text-center">Estoque</th>
                <th className="p-3.5">Situação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-700/50 text-gray-300">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-gray-500 italic">Nenhuma publicação cadastrada.</td>
                </tr>
              ) : (
                filteredItems.map(i => {
                  const locName = locations.find(l => l.id === i.locationId)?.name || i.location?.name || "Geral";
                  return (
                    <tr key={i.id} className="hover:bg-dark-700/20 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-primary-500">{i.code}</td>
                      <td className="p-3.5 font-medium text-gray-100">{i.name}</td>
                      <td className="p-3.5 text-gray-400">{locName}</td>
                      <td className="p-3.5 text-center font-mono font-bold">{i.quantity}</td>
                      <td className="p-3.5">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          i.status === 'DISPONIVEL' ? 'bg-green-500/10 text-green-400' :
                          i.status === 'ESTOQUE_BAIXO' ? 'bg-yellow-500/10 text-yellow-400' :
                          'bg-red-500/10 text-red-400'
                        }`}>
                          {i.status.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        <div className="flex items-center justify-between text-xs text-gray-400">
          <Button variant="outline" size="sm" disabled={pageCursors.length === 0} onClick={() => changePage("previous")}>Página anterior</Button>
          <span>Página {pageCursors.length + 1}</span>
          <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => changePage("next")}>Carregar mais</Button>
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
  const { showToast } = useToast();
  const { role } = useAuth();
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
      to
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
    return subscribeAuditLogsPage(50, filters, (page) => {
      setLogs(page.logs);
      setLastVisible(page.lastVisible);
      setHasMore(page.hasMore);
      setLoading(false);
      const currentScope = filterScope.current;
      void getExistingAuditTargets(page.logs).then((targets) => {
        if (currentScope !== filterScope.current) return;
        setExistingTargets((previous) => new Set([...previous, ...targets]));
      }).catch((error) => {
        console.error("Falha ao verificar os destinos dos logs:", error);
        showToast("Não foi possível verificar os links dos registros.", "error");
      });
    }, (error) => {
      console.error("Falha ao carregar a auditoria:", error);
      setLoadError("Não foi possível carregar a auditoria. Verifique suas permissões e tente novamente.");
      setLoading(false);
    });
  }, [filters, refreshKey, showToast]);

  useEffect(() => {
    void getAuditSummary().then(setSummary).catch((error) => {
      console.error("Falha ao carregar os indicadores da auditoria:", error);
      showToast("Não foi possível carregar os indicadores da auditoria.", "error");
    });
  }, [showToast, summaryRefresh]);

  const searchFilteredLogs = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return logs;
    return logs.filter((log) => [
      log.action,
      log.entity,
      log.details,
      log.userName,
      log.userRole,
      ...(log.changes || []).flatMap((change) => [change.field, change.before, change.after])
    ].some((value) => String(value || "").toLocaleLowerCase("pt-BR").includes(term)));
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
      ? allLogs.filter((log) => [
        log.action,
        log.entity,
        log.details,
        log.userName,
        log.userRole,
        ...(log.changes || []).flatMap((change) => [change.field, change.before, change.after])
      ].some((value) => String(value || "").toLocaleLowerCase("pt-BR").includes(term)))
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
        const text = String(value ?? "").replace(/^[=+\-@]/, (prefix) => `'${prefix}`);
        return `"${text.replace(/"/g, '""')}"`;
      };
      const rows = [
        ["Data", "Usuário", "Papel", "Ação", "Entidade", "ID da entidade", "Detalhes", "Alterações"].map(csvCell).join(","),
        ...exportData.map((log) => [
          new Date(log.createdAt).toLocaleString("pt-BR"),
          log.userName,
          log.userRole,
          log.action,
          log.entity,
          log.entityId,
          log.details,
          JSON.stringify(log.changes || [])
        ].map(csvCell).join(","))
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
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable")
      ]);
      const doc = new jsPDF({ orientation: "landscape" });
      doc.setFontSize(16);
      doc.text("ItemHub - Trilha de Auditoria", 14, 16);
      doc.setFontSize(9);
      doc.text(`Gerado em ${new Date().toLocaleString("pt-BR")}`, 14, 23);
      autoTable(doc, {
        startY: 30,
        head: [["Data", "Usuário", "Papel", "Ação", "Entidade", "Detalhes"]],
        body: exportData.map((log) => [
          new Date(log.createdAt).toLocaleString("pt-BR"),
          log.userName,
          log.userRole,
          log.action,
          `${log.entity}${log.entityId ? ` (${log.entityId})` : ""}`,
          `${log.details}${log.changes?.length
            ? ` | ${log.changes.map((change) => `${change.field}: ${change.before || "—"} → ${change.after || "—"}`).join("; ")}`
            : ""}`
        ]),
        styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
        headStyles: { fillColor: [5, 8, 18] },
        columnStyles: { 5: { cellWidth: 95 } }
      });
      doc.save(`itemhub_auditoria_${new Date().toISOString().slice(0, 10)}.pdf`);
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
      }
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
      void getExistingAuditTargets(page.logs).then((targets) => {
        if (scope === filterScope.current) {
          setExistingTargets((previous) => new Set([...previous, ...targets]));
        }
      }).catch((error) => {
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
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <select
        aria-label="Filtrar por período"
        className="min-h-10 rounded-xl border border-dark-600 bg-dark-900 px-3 text-xs text-gray-200"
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
      </select>
      <select
        aria-label="Filtrar por usuário"
        className="min-h-10 rounded-xl border border-dark-600 bg-dark-900 px-3 text-xs text-gray-200"
        value={userFilter}
        onChange={(event) => {
          resetFilteredPage();
          setUserFilter(event.target.value);
        }}
      >
        <option value="">Todos os usuários</option>
        {userOptions.map(([uid, name]) => <option key={uid} value={uid}>{name}</option>)}
      </select>
      <select
        aria-label="Filtrar por ação"
        className="min-h-10 rounded-xl border border-dark-600 bg-dark-900 px-3 text-xs text-gray-200"
        value={actionFilter}
        onChange={(event) => {
          resetFilteredPage();
          setActionFilter(event.target.value);
        }}
      >
        <option value="">Todas as ações</option>
        {["CREATE", "UPDATE", "DELETE", "STOCK_MOVEMENT", "ROLE_CHANGE", "BLOCK", "UNBLOCK", "USER_REMOVAL", "LOGIN", "LOGIN_REQUEST", "ACCESS_APPROVED", "ACCESS_REJECTED", "EXPORT", "RESET"].map((action) => (
          <option key={action} value={action}>{action.replace(/_/g, " ")}</option>
        ))}
      </select>
      <select
        aria-label="Filtrar por entidade"
        className="min-h-10 rounded-xl border border-dark-600 bg-dark-900 px-3 text-xs text-gray-200"
        value={entityFilter}
        onChange={(event) => {
          resetFilteredPage();
          setEntityFilter(event.target.value);
        }}
      >
        <option value="">Todas as entidades</option>
        {["Item", "Categoria", "Estante", "User", "AccessRequest", "Sistema", "AuditLog"].map((entity) => (
          <option key={entity} value={entity}>{entity}</option>
        ))}
      </select>
      {periodFilter === "CUSTOM" && (
        <div className="grid grid-cols-2 gap-2 sm:col-span-2 lg:col-span-4">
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

  const renderLogCard = (log: AuditLog, index: number, compact: boolean) => {
    const actionTones: Record<string, string> = {
      CREATE: "border-green-500/30 bg-green-500/10 text-green-300",
      UPDATE: "border-yellow-500/30 bg-yellow-500/10 text-yellow-300",
      DELETE: "border-red-500/30 bg-red-500/10 text-red-300",
      STOCK_MOVEMENT: "border-primary-500/30 bg-primary-500/10 text-primary-300",
      ROLE_CHANGE: "border-purple-500/30 bg-purple-500/10 text-purple-300",
      BLOCK: "border-red-500/30 bg-red-500/10 text-red-300",
      UNBLOCK: "border-green-500/30 bg-green-500/10 text-green-300",
      USER_REMOVAL: "border-red-500/30 bg-red-500/10 text-red-300",
      LOGIN: "border-gray-500/30 bg-gray-500/10 text-gray-300",
      LOGIN_REQUEST: "border-blue-500/30 bg-blue-500/10 text-blue-300",
      ACCESS_APPROVED: "border-green-500/30 bg-green-500/10 text-green-300",
      ACCESS_REJECTED: "border-red-500/30 bg-red-500/10 text-red-300",
      EXPORT: "border-cyan-500/30 bg-cyan-500/10 text-cyan-300",
      RESET: "border-orange-500/30 bg-orange-500/10 text-orange-300"
    };
    const isExpanded = expandedLogId === log.id;
    const itemTargetExists = existingTargets.has(`Item:${log.entityId}`);
    const userTargetExists = existingTargets.has(`User:${log.entityId}`);

    return (
      <motion.article
        key={log.id}
        initial={{ opacity: 0, x: -8 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ delay: Math.min(index * 0.02, 0.2) }}
        className={`relative border border-dark-700/80 bg-dark-900/40 hover:bg-dark-900/60 ${compact ? "rounded-xl p-3" : "rounded-2xl p-4"}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <span className={`inline-flex rounded-full border px-2 py-1 text-[9px] font-black uppercase tracking-wide ${actionTones[log.action] || "border-dark-600 bg-dark-800 text-gray-300"}`}>
              {log.action.replace(/_/g, " ")}
            </span>
            <h3 className="mt-2 text-xs font-semibold text-gray-100">{log.entity}</h3>
          </div>
          <time className="shrink-0 text-right text-[10px] text-gray-500">
            {new Date(log.createdAt).toLocaleString("pt-BR")}
          </time>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-gray-300">{log.details}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-dark-700/60 pt-2 text-[10px] text-gray-500">
          <span>{log.userName || "Usuário desconhecido"}</span>
          <span>·</span>
          <span>{log.userRole || "—"}</span>
          {log.entityId && <span className="ml-auto font-mono text-gray-600">{log.entityId}</span>}
        </div>
        {(itemTargetExists || userTargetExists) && (
          <div className="mt-2 flex gap-3">
            {itemTargetExists && (
              <Link to={`/items/${encodeURIComponent(log.entityId)}`} className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary-300 hover:text-primary-200">
                Abrir item <ExternalLink className="h-3 w-3" />
              </Link>
            )}
            {userTargetExists && (
              <Link to={`/admin/users?uid=${encodeURIComponent(log.entityId)}`} className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary-300 hover:text-primary-200">
                Abrir usuário <ExternalLink className="h-3 w-3" />
              </Link>
            )}
          </div>
        )}
        {!!log.changes?.length && (
          <div className="mt-2">
            <button
              type="button"
              className="text-[10px] font-semibold text-primary-300 underline underline-offset-2"
              aria-expanded={isExpanded}
              onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
            >
              {isExpanded ? "Ocultar alterações" : `Ver ${log.changes.length} alterações`}
            </button>
            {isExpanded && (
              <ul className="mt-2 space-y-1 rounded-lg bg-dark-950/70 p-2 text-[10px]">
                {log.changes.map((change, changeIndex) => (
                  <li key={`${log.id}-${change.field}-${changeIndex}`} className="text-gray-400">
                    <strong className="text-gray-200">{change.field}</strong>: {change.before || "—"} → {change.after || "—"}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </motion.article>
    );
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-col gap-4">
        <div>
          <h2 className="text-sm font-bold text-gray-100">Trilha de auditoria</h2>
          <p className="text-xs text-gray-400">Registro somente leitura das ações realizadas no ItemHub.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            aria-label="Buscar nos registros"
            placeholder="Buscar ação, usuário ou detalhe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-w-0 flex-1"
          />
          <DeviceSwitch
            mobile={
              <Button variant="outline" className="w-full gap-2" onClick={() => setIsFilterSheetOpen(true)}>
                <Filter className="h-4 w-4" /> Filtros
              </Button>
            }
            desktop={filterControls}
          />
          {role === "SUPER_ADMIN" && (
            <Button variant="danger" size="sm" onClick={handleClearLogs} className="gap-2 text-xs">
              <Trash2 className="w-3 h-3" />
              Limpar Logs
            </Button>
          )}
          <div className="flex gap-2">
            <Button variant="primary" size="sm" onClick={handleExportCSV} isLoading={exporting === "CSV"} className="flex-1 gap-2 text-xs">
              <Download className="w-3 h-3" /> CSV
            </Button>
            <Button variant="accent" size="sm" onClick={handleExportPDF} isLoading={exporting === "PDF"} className="flex-1 gap-2 text-xs">
              <Printer className="w-3 h-3" /> PDF
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[
          { label: "Ações hoje", value: summary?.actionsToday ?? "—", icon: CalendarDays, color: "text-primary-300" },
          { label: "Usuários ativos", value: summary?.activeUsers ?? "—", icon: Users, color: "text-green-300" },
          { label: "Exclusões", value: summary?.deletions ?? "—", icon: Trash2, color: "text-red-300" }
        ].map((metric) => (
          <div key={metric.label} className="flex items-center gap-3 rounded-xl border border-dark-700 bg-dark-900/40 p-3">
            <metric.icon className={`h-4 w-4 ${metric.color}`} />
            <div>
              <p className="text-[10px] text-gray-500">{metric.label}</p>
              <p className="text-sm font-bold text-gray-100">{metric.value}</p>
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="space-y-2"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>
      ) : loadError ? (
        <div className="rounded-xl border border-red-500/30 p-6 text-center">
          <p className="text-sm text-red-300">{loadError}</p>
          <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>Tentar novamente</Button>
        </div>
      ) : searchFilteredLogs.length === 0 ? (
          <p className="text-xs text-gray-500 text-center p-12 border border-dashed border-dark-700 rounded-2xl">
            Nenhum registro de auditoria encontrado.
          </p>
      ) : (
        <DeviceSwitch
          mobile={<div className="max-h-[55vh] space-y-2 overflow-y-auto pr-1">{searchFilteredLogs.map((log, index) => renderLogCard(log, index, true))}</div>}
          desktop={<div className="max-h-[65vh] space-y-2.5 overflow-y-auto pr-2 custom-scrollbar">{searchFilteredLogs.map((log, index) => renderLogCard(log, index, false))}</div>}
        />
      )}
      {!loading && !loadError && hasMore && (
        <div className="flex justify-center border-t border-dark-700 pt-3">
          <Button variant="outline" onClick={handleLoadMore} isLoading={loadingMore} className="min-w-40">
            Carregar mais registros
          </Button>
        </div>
      )}
      <AnimatePresence>
        {isFilterSheetOpen && (
          <motion.div
            className="fixed inset-0 z-[60] flex items-end bg-black/70"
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
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border border-dark-700 bg-dark-800 p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-bold text-gray-100">Filtrar auditoria</h3>
                <button aria-label="Fechar filtros" onClick={() => setIsFilterSheetOpen(false)} className="rounded-lg p-2 text-gray-400 hover:bg-dark-700 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {filterControls}
              <Button className="mt-4 w-full" onClick={() => setIsFilterSheetOpen(false)}>Aplicar filtros</Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {dialog}
    </Card>
  );
};
