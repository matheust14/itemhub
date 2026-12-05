import React, { useState, useEffect } from "react";
import { coreStore, Category, Location, StockMovement, AuditLog } from "../services/api.js";
import { Card, Button, Input, Modal, Attribution, Skeleton, useConfirm, useToast } from "../components/UI.js";
import { Layers, Plus, Tag, MapPin, FileText, Download, Printer, Edit2, Trash2, Check, X, Info, Trash, Save, Search } from "lucide-react";
import { motion } from "framer-motion";
import { useDevice } from "../device/DeviceContext.js";
import { useAuth } from "../hooks/useAuth.js";
import { subscribeStockMovementsPage } from "../services/items.js";
import { subscribeAuditLogsPage } from "../services/audit.js";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";

// 1. Categorias & Localizações Integradas
export const CategoriesAndLocations: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [newCat, setNewCat] = useState("");
  const [newLoc, setNewLoc] = useState("");

  const [editingCat, setEditingCat] = useState<{id: string, name: string} | null>(null);
  const [editingLoc, setEditingLoc] = useState<{id: string, name: string} | null>(null);

  const [deleteModal, setDeleteModal] = useState<{ type: 'CAT' | 'LOC', id: string, name: string } | null>(null);

  const { showToast } = useToast();
  const { role } = useAuth();
  const canManageTaxonomy = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(role);

  useEffect(() => {
    refresh();
  }, []);

  const refresh = async () => {
    await coreStore.refreshCategories();
    await coreStore.refreshLocations();
    setCategories([...coreStore.getCategories()]);
    setLocations([...coreStore.getLocations()]);
  };

  const handleAddCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCat.trim()) return;
    try {
      await coreStore.addCategory(newCat.trim());
      showToast(`Categoria "${newCat.trim()}" adicionada!`, "success");
      setNewCat("");
      await refresh();
    } catch (err: any) {
      showToast(err.message || "Erro ao adicionar categoria.", "error");
    }
  };

  const handleAddLoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLoc.trim()) return;
    try {
      await coreStore.addLocation(newLoc.trim());
      showToast(`Estante "${newLoc.trim()}" adicionada!`, "success");
      setNewLoc("");
      await refresh();
    } catch (err: any) {
      showToast(err.message || "Erro ao adicionar localização.", "error");
    }
  };

  const handleEditCat = async (id: string, name: string) => {
    try {
      await coreStore.updateCategory(id, name);
      showToast("Categoria atualizada!", "success");
      setEditingCat(null);
      await refresh();
    } catch (err: any) {
      showToast(err.message || "Erro ao editar categoria.", "error");
    }
  };

  const handleEditLoc = async (id: string, name: string) => {
    try {
      await coreStore.updateLocation(id, name);
      showToast("Localização atualizada!", "success");
      setEditingLoc(null);
      await refresh();
    } catch (err: any) {
      showToast(err.message || "Erro ao editar localização.", "error");
    }
  };

  const confirmDeleteTaxonomy = async () => {
    if (!deleteModal) return;
    try {
      if (deleteModal.type === 'CAT') {
        await coreStore.deleteCategory(deleteModal.id);
        showToast("Categoria removida.", "info");
      } else {
        await coreStore.deleteLocation(deleteModal.id);
        showToast("Localização removida.", "info");
      }
      setDeleteModal(null);
      await refresh();
    } catch (err: any) {
      showToast(err.message || "Erro ao excluir.", "error");
    }
  };

  return (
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
            <Input placeholder="Nova categoria..." value={newCat} onChange={(e) => setNewCat(e.target.value)} />
            <Button type="submit" variant="primary" size="sm" className="p-2.5 shrink-0"><Plus className="w-4 h-4" /></Button>
          </form>
        )}

        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-2 custom-scrollbar">
          {categories.map(c => (
            <div key={c.id} className="p-2.5 bg-dark-900/40 rounded-xl border border-dark-700/60 text-xs flex justify-between items-center text-gray-200 hover:bg-dark-900/60 transition-colors">
              {editingCat?.id === c.id ? (
                <div className="flex items-center gap-2 w-full">
                  <input
                    className="bg-dark-900 border border-dark-600 rounded-lg px-2.5 py-1 flex-1 text-white text-xs focus:outline-none focus:border-primary-500"
                    value={editingCat.name}
                    onChange={(e) => setEditingCat({ ...editingCat, name: e.target.value })}
                  />
                  <button onClick={() => handleEditCat(c.id, editingCat.name)} className="text-green-400 hover:text-green-300 p-1"><Check className="w-4 h-4" /></button>
                  <button onClick={() => setEditingCat(null)} className="text-red-400 hover:text-red-300 p-1"><X className="w-4 h-4" /></button>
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
                    <button onClick={() => setEditingCat({ id: c.id, name: c.name })} className="p-1 text-gray-400 hover:text-primary-400"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setDeleteModal({ type: 'CAT', id: c.id, name: c.name })} className="p-1 text-gray-400 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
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
            <Input placeholder="Nova localização..." value={newLoc} onChange={(e) => setNewLoc(e.target.value)} />
            <Button type="submit" variant="primary" size="sm" className="p-2.5 shrink-0"><Plus className="w-4 h-4" /></Button>
          </form>
        )}

        <div className="space-y-1.5 max-h-72 overflow-y-auto pr-2 custom-scrollbar">
          {locations.map(l => (
            <div key={l.id} className="p-2.5 bg-dark-900/40 rounded-xl border border-dark-700/60 text-xs flex justify-between items-center text-gray-200 hover:bg-dark-900/60 transition-colors">
              {editingLoc?.id === l.id ? (
                <div className="flex items-center gap-2 w-full">
                  <input
                    className="bg-dark-900 border border-dark-600 rounded-lg px-2.5 py-1 flex-1 text-white text-xs focus:outline-none focus:border-primary-500"
                    value={editingLoc.name}
                    onChange={(e) => setEditingLoc({ ...editingLoc, name: e.target.value })}
                  />
                  <button onClick={() => handleEditLoc(l.id, editingLoc.name)} className="text-green-400 hover:text-green-300 p-1"><Check className="w-4 h-4" /></button>
                  <button onClick={() => setEditingLoc(null)} className="text-red-400 hover:text-red-300 p-1"><X className="w-4 h-4" /></button>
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
                    <button onClick={() => setEditingLoc({ id: l.id, name: l.name })} className="p-1 text-gray-400 hover:text-accent-blue"><Edit2 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => setDeleteModal({ type: 'LOC', id: l.id, name: l.name })} className="p-1 text-gray-400 hover:text-red-400"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>}
                </>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Modal de Confirmação */}
      {canManageTaxonomy && <Modal
        isOpen={!!deleteModal}
        onClose={() => setDeleteModal(null)}
        title="Excluir Registro"
        onConfirm={confirmDeleteTaxonomy}
        confirmText="Excluir"
        confirmVariant="danger"
      >
        <p>Tem certeza que deseja remover <strong>"{deleteModal?.name}"</strong>?</p>
      </Modal>}
    </div>
  );
};

// 2. Histórico Completo de Movimentações com Filtro
export const MovementsHistory: React.FC = () => {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState("");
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
    });
  }, [cursor, refreshKey]);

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

  const filteredMovements = movements.filter(m => {
    const matchesSearch = (m.itemName || "").toLowerCase().includes(search.toLowerCase()) ||
                          (m.reason || "").toLowerCase().includes(search.toLowerCase());
    const matchesType = selectedType ? m.type === selectedType : true;
    return matchesSearch && matchesType;
  });

  return (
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
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-gray-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Buscar por publicação..."
              className="bg-dark-900 border border-dark-600 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary-500"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            className="bg-dark-900 border border-dark-600 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-primary-500 cursor-pointer"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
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
      ) : <div className="overflow-x-auto border border-dark-700/80 rounded-xl shadow-inner">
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
                  <td className="p-3 text-gray-400">{m.userName || m.user?.name || "Admin"}</td>
                  <td className="p-3 text-gray-400">{m.reason}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>}
      {!loading && !loadError && (
        <div className="flex items-center justify-between text-xs text-gray-400">
          <Button variant="outline" size="sm" disabled={pageCursors.length === 0} onClick={() => changePage("previous")}>Página anterior</Button>
          <span>Página {pageCursors.length + 1}</span>
          <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => changePage("next")}>Carregar mais</Button>
        </div>
      )}
    </Card>
  );
};

// 3. Relatórios Estruturados com PDF & CSV
export const Reports: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const { showToast } = useToast();
  const device = useDevice();

  useEffect(() => {
    coreStore.refreshItems().then(() => {
      setItems(coreStore.getItems());
    });
  }, []);

  const filteredItems = items.filter(i =>
    i.name.toLowerCase().includes(search.toLowerCase()) ||
    i.code.toLowerCase().includes(search.toLowerCase())
  );

  const handleGeneratePDF = async () => {
    if (items.length === 0) {
      showToast("Não existem dados disponíveis para gerar o relatório.", "warning");
      return;
    }

    setIsGeneratingPDF(true);
    try {
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable")
      ]);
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

      const locations = coreStore.getLocations();
      const tableData = filteredItems.map(i => {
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

  const handleExportCSV = () => {
    const locations = coreStore.getLocations();
    let csvContent = "data:text/csv;charset=utf-8,Codigo,Nome,Localizacao,Quantidade,Status\n";
    filteredItems.forEach(i => {
      const locName = locations.find(l => l.id === i.locationId)?.name || i.location?.name || "N/A";
      csvContent += `${i.code},"${i.name}","${locName}",${i.quantity},${i.status}\n`;
    });
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `inventario_publicacoes_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Arquivo CSV exportado!", "success");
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
          <Button variant="accent" size="sm" onClick={handleGeneratePDF} className="gap-2 text-xs" isLoading={isGeneratingPDF}>
            <Printer className="w-3.5 h-3.5" />
            Gerar PDF
          </Button>
          <Button variant="primary" size="sm" onClick={handleExportCSV} className="gap-2 text-xs">
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="w-3.5 h-3.5 text-gray-500 absolute left-3 top-2.5" />
        <input
          type="text"
          placeholder="Filtrar publicações no relatório..."
          className="w-full bg-dark-900 border border-dark-600 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white focus:outline-none focus:border-primary-500"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="border border-dark-700 rounded-xl overflow-hidden shadow-sm">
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
                  const locName = coreStore.getLocations().find(l => l.id === i.locationId)?.name || i.location?.name || "Geral";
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
    </Card>
  );
};

// 4. Logs de Auditoria para Admin
export const AdminLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [search, setSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState<"ALL" | "TODAY" | "7" | "30">("ALL");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursors, setPageCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const { showToast } = useToast();
  const { role } = useAuth();
  const { confirm, dialog } = useConfirm();

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    return subscribeAuditLogsPage(50, cursor, (page) => {
      setLogs(page.logs);
      setLastVisible(page.lastVisible);
      setHasMore(page.hasMore);
      setLoading(false);
    }, (error) => {
      console.error("Falha ao carregar a auditoria:", error);
      setLoadError("Não foi possível carregar a auditoria. Verifique suas permissões e tente novamente.");
      setLoading(false);
    });
  }, [cursor, refreshKey]);

  const filteredLogs = logs.filter(l =>
    (l.action || "").toLowerCase().includes(search.toLowerCase()) ||
    (l.details || "").toLowerCase().includes(search.toLowerCase()) ||
    (l.userName || "").toLowerCase().includes(search.toLowerCase())
  ).filter((log) => !actionFilter || log.action === actionFilter)
    .filter((log) => !entityFilter || log.entity === entityFilter)
    .filter((log) => {
      if (periodFilter === "ALL") return true;
      const date = new Date(log.createdAt);
      const start = new Date();
      if (periodFilter === "TODAY") start.setHours(0, 0, 0, 0);
      else start.setDate(start.getDate() - Number(periodFilter));
      return date >= start;
    });

  const changeLogPage = (direction: "next" | "previous") => {
    if (direction === "next" && lastVisible && hasMore) {
      setPageCursors((previous) => [...previous, lastVisible]);
      setCursor(lastVisible);
    } else if (direction === "previous") {
      const previous = pageCursors.slice(0, -1);
      setPageCursors(previous);
      setCursor(previous.length ? previous[previous.length - 1] : null);
    }
  };

  const handleExportCSV = () => {
    if (filteredLogs.length === 0) return;
    const csvCell = (value: string) => `"${value.replace(/"/g, '""')}"`;
    const rows = [
      ["Data", "Ação", "Entidade", "Detalhes", "Usuário", "Papel"].map(csvCell).join(","),
      ...filteredLogs.map((log) => [
        new Date(log.createdAt).toLocaleString("pt-BR"),
        log.action,
        log.entity,
        log.details,
        log.userName || "Sistema",
        log.userRole || ""
      ].map((value) => csvCell(String(value))).join(","))
    ];
    const blob = new Blob(["\uFEFF", rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `logs_auditoria_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("Logs exportados em CSV!", "success");
  };

  const handleClearLogs = async () => {
    const accepted = await confirm({
      title: "Limpar a trilha de auditoria",
      description: "Esta ação remove permanentemente todos os registros de auditoria e não pode ser desfeita.",
      confirmText: "Limpar logs",
      variant: "danger",
      requiredText: "LIMPAR"
    });
    if (accepted) {
      try {
      await coreStore.clearAuditLogs();
      showToast("Trilha de auditoria limpa.", "info");
      setLogs([]);
      setCursor(null);
      setPageCursors([]);
      setRefreshKey((key) => key + 1);
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Não foi possível limpar os logs.", "error");
      }
    }
  };

  return (
    <Card className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-sm font-bold text-gray-100">Registros do Sistema</h2>
          <p className="text-xs text-gray-400">Trilha de auditoria das ações realizadas pelos servos.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Input
            placeholder="Buscar por ação, usuário ou detalhe..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-48"
          />
          <select
            aria-label="Filtrar por ação"
            className="rounded-xl border border-dark-600 bg-dark-900 px-3 text-xs text-gray-200"
            value={actionFilter}
            onChange={(event) => setActionFilter(event.target.value)}
          >
            <option value="">Todas as ações</option>
            {["CREATE", "UPDATE", "DELETE", "STOCK_MOVEMENT", "ROLE_CHANGE", "BLOCK", "UNBLOCK", "LOGIN", "RESET", "USER_REMOVAL"].map((action) => (
              <option key={action} value={action}>{action.replace(/_/g, " ")}</option>
            ))}
          </select>
          <select
            aria-label="Filtrar por entidade"
            className="rounded-xl border border-dark-600 bg-dark-900 px-3 text-xs text-gray-200"
            value={entityFilter}
            onChange={(event) => setEntityFilter(event.target.value)}
          >
            <option value="">Todas as entidades</option>
            {["Item", "Categoria", "Estante", "User", "Sistema"].map((entity) => (
              <option key={entity} value={entity}>{entity}</option>
            ))}
          </select>
          <select
            aria-label="Filtrar por período"
            className="rounded-xl border border-dark-600 bg-dark-900 px-3 text-xs text-gray-200"
            value={periodFilter}
            onChange={(event) => setPeriodFilter(event.target.value as typeof periodFilter)}
          >
            <option value="ALL">Todo período</option>
            <option value="TODAY">Hoje</option>
            <option value="7">Últimos 7 dias</option>
            <option value="30">Últimos 30 dias</option>
          </select>
          {role === "SUPER_ADMIN" && (
            <Button variant="danger" size="sm" onClick={handleClearLogs} className="gap-2 text-xs">
              <Trash2 className="w-3 h-3" />
              Limpar Logs
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={handleExportCSV} className="gap-2 text-xs">
            <Download className="w-3 h-3" />
            CSV
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-2"><Skeleton className="h-20 w-full" /><Skeleton className="h-20 w-full" /></div>
      ) : loadError ? (
        <div className="rounded-xl border border-red-500/30 p-6 text-center">
          <p className="text-sm text-red-300">{loadError}</p>
          <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>Tentar novamente</Button>
        </div>
      ) : <div className="space-y-3 max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
        {filteredLogs.length === 0 ? (
          <p className="text-xs text-gray-500 text-center p-12 border border-dashed border-dark-700 rounded-2xl">
            Nenhum registro de auditoria encontrado.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredLogs.map((log, index) => {
              const isCreate = log.action.includes('CREATE');
              const isDelete = log.action.includes('DELETE');
              const isUpdate = log.action.includes('UPDATE');
              const isStock = log.action.includes('STOCK');

              let Icon = Info;
              let iconColor = "text-accent-blue";
              let borderColor = "border-dark-700";

              if (isCreate) { Icon = Plus; iconColor = "text-green-400"; }
              else if (isDelete) { Icon = Trash; iconColor = "text-red-400"; }
              else if (isUpdate) { Icon = Save; iconColor = "text-yellow-400"; }
              else if (isStock) { Icon = Layers; iconColor = "text-primary-500"; }

              return (
                <motion.div
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: Math.min(index * 0.03, 0.3) }}
                  key={log.id}
                  className={`p-3.5 bg-dark-900/40 rounded-xl border ${borderColor} transition-all hover:bg-dark-900/60`}
                >
                  <div className="flex gap-3.5 items-start">
                    <div className={`p-2 rounded-lg bg-dark-800 border border-dark-700 ${iconColor} shrink-0 mt-0.5`}>
                      <Icon className="w-4 h-4" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex justify-between items-start mb-1">
                        <span className={`text-[10px] font-black uppercase tracking-widest ${iconColor}`}>
                          {log.action.replace('_', ' ')}
                        </span>
                        <span className="text-[10px] text-gray-600 font-mono">
                          {new Date(log.createdAt).toLocaleString('pt-BR')}
                        </span>
                      </div>

                      <p className="text-gray-200 text-xs font-medium leading-relaxed mb-2">
                        {log.details}
                      </p>

                      <div className="flex items-center gap-2 border-t border-dark-700/30 pt-1.5 mt-1.5 text-[10px]">
                        <span className="text-gray-500">Servo: <span className="text-gray-300 font-semibold">{log.userName || "Sistema"}</span></span>
                        <span className="text-gray-500">{log.userRole || "—"}</span>
                        <span className="text-gray-600 px-2 py-0.5 bg-dark-900 rounded-full ml-auto uppercase font-mono">
                          {log.entity}
                        </span>
                      </div>
                      {!!log.changes?.length && (
                        <div className="mt-2">
                          <button
                            type="button"
                            className="text-[10px] text-primary-400 underline underline-offset-2"
                            onClick={() => setExpandedLogId(expandedLogId === log.id ? null : log.id)}
                          >
                            {expandedLogId === log.id ? "Ocultar alterações" : "Ver alterações"}
                          </button>
                          {expandedLogId === log.id && (
                            <ul className="mt-2 space-y-1 rounded-lg bg-dark-900/70 p-2 text-[10px]">
                              {log.changes.map((change, changeIndex) => (
                                <li key={`${log.id}-${change.field}-${changeIndex}`} className="text-gray-400">
                                  <strong className="text-gray-200">{change.field}</strong>: {change.before || "—"} → {change.after || "—"}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>}
      {!loading && !loadError && (
        <div className="flex items-center justify-between border-t border-dark-700 pt-3 text-xs text-gray-400">
          <Button variant="outline" size="sm" disabled={pageCursors.length === 0} onClick={() => changeLogPage("previous")}>Página anterior</Button>
          <span>Página {pageCursors.length + 1} · até 50 registros</span>
          <Button variant="outline" size="sm" disabled={!hasMore} onClick={() => changeLogPage("next")}>Carregar mais</Button>
        </div>
      )}
      {dialog}
    </Card>
  );
};
