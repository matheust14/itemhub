import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { coreStore, Item, Category, Location } from "../services/api.js";
import { Card, Button, Input, Select, Textarea, Badge, Modal, Skeleton, Attribution, useToast } from "../components/UI.js";
import { Plus, Search, Eye, Copy, Trash2, LayoutGrid, List, SlidersHorizontal, RefreshCw, X } from "lucide-react";
import { Link } from "react-router-dom";
import { subscribeItemsPage } from "../services/items.js";
import { validateItemImage } from "../services/storage.js";
import { useAuth } from "../hooks/useAuth.js";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";

export const Items: React.FC = () => {
  const [items, setItems] = useState<Item[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursor, setPageCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursors, setPageCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([]);

  // Filtros & Visualização
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [selectedStatus, setSelectedStatus] = useState("");
  const [sortBy, setSortBy] = useState<"NEWEST" | "NAME" | "QTY_DESC" | "QTY_ASC">("NEWEST");
  const [viewMode, setViewMode] = useState<"GRID" | "TABLE">("GRID");

  // Modal de Cadastro/Edição
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalTitle, setModalTitle] = useState("Registrar Nova Publicação");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState({
    id: "",
    name: "",
    code: "",
    description: "",
    categoryId: "",
    locationId: "",
    quantity: 0,
    minQuantity: 0,
    unit: "exemplares",
    supplier: "Betel",
    price: "",
    imageUrl: ""
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  // Modal de Confirmação de Exclusão
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const { showToast } = useToast();
  const { role } = useAuth();
  const canEditItems = role !== "VIEWER";
  const canDeleteItems = ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(role);

  useEffect(() => {
    coreStore.refreshCategories().then(() => setCategories([...coreStore.getCategories()]));
    coreStore.refreshLocations().then(() => setLocations([...coreStore.getLocations()]));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    const unsubscribe = subscribeItemsPage(
      { categoryId: selectedCategory || undefined, namePrefix: debouncedSearch || undefined },
      12,
      pageCursor,
      (page) => {
        setItems(page.items);
        setLastVisible(page.lastVisible);
        setHasMore(page.hasMore);
        setLoading(false);
      },
      (error) => {
        console.error("Falha ao carregar itens do Firestore:", error);
        setLoadError("Não foi possível carregar as publicações. Verifique a conexão e tente novamente.");
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [pageCursor, refreshKey, debouncedSearch, selectedCategory]);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return;
    }
    const preview = URL.createObjectURL(imageFile);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [imageFile]);

  const refreshData = async () => {
    setLoading(true);
    setLoadError("");
    setRefreshKey((current) => current + 1);
    const [categoriesResult, locationsResult] = await Promise.allSettled([
      coreStore.refreshCategories(),
      coreStore.refreshLocations()
    ]);
    if (categoriesResult.status === "fulfilled") setCategories([...coreStore.getCategories()]);
    if (locationsResult.status === "fulfilled") setLocations([...coreStore.getLocations()]);
  };

  const goToNextPage = () => {
    if (!lastVisible || !hasMore) return;
    setPageCursors((cursors) => [...cursors, lastVisible]);
    setPageCursor(lastVisible);
  };

  const goToPreviousPage = () => {
    const previousCursors = pageCursors.slice(0, -1);
    setPageCursors(previousCursors);
    setPageCursor(previousCursors.length ? previousCursors[previousCursors.length - 1] : null);
  };

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (!file) return;
    try {
      validateItemImage(file);
      setImageFile(file);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Arquivo de imagem inválido.", "error");
      event.target.value = "";
    }
  };

  const handleOpenCreate = () => {
    setModalTitle("Registrar Nova Publicação");
    setFormErrors({});
    setForm({
      id: "",
      name: "",
      code: `PUB-${Math.floor(1000 + Math.random() * 9000)}`,
      description: "",
      categoryId: categories[0]?.id || "",
      locationId: locations[0]?.id || "",
      quantity: 10,
      minQuantity: 5,
      unit: "exemplares",
      supplier: "Betel",
      price: "",
      imageUrl: ""
    });
    setImageFile(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: Item) => {
    setModalTitle("Editar Detalhes da Publicação");
    setFormErrors({});
    setForm({
      id: item.id,
      name: item.name,
      code: item.code,
      description: item.description || "",
      categoryId: item.categoryId,
      locationId: item.locationId,
      quantity: item.quantity,
      minQuantity: item.minQuantity,
      unit: item.unit,
      supplier: item.supplier || "Betel",
      price: item.price?.toString() || "",
      imageUrl: item.imageUrl || ""
    });
    setImageFile(null);
    setIsModalOpen(true);
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!form.name.trim()) errors.name = "O título é obrigatório.";
    if (!form.code.trim()) errors.code = "O código/símbolo é obrigatório.";
    if (categories.length > 0 && !form.categoryId) errors.categoryId = "Selecione uma categoria.";
    if (locations.length > 0 && !form.locationId) errors.locationId = "Selecione uma localização.";
    if (form.quantity < 0) errors.quantity = "Quantidade não pode ser negativa.";
    if (form.minQuantity < 0) errors.minQuantity = "Alerta mínimo não pode ser negativo.";
    if (form.price !== "" && (!Number.isFinite(Number(form.price)) || Number(form.price) < 0)) errors.price = "Informe um preço válido.";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      if (form.id) {
        await coreStore.updateItem(form.id, {
          ...form,
          price: form.price === "" ? null : Number(form.price)
        }, imageFile || undefined);
        showToast("Publicação atualizada com sucesso!", "success");
      } else {
        await coreStore.createItem({
          ...form,
          price: form.price === "" ? null : Number(form.price)
        }, imageFile || undefined);
        showToast("Nova publicação cadastrada no banco de dados!", "success");
      }
      setIsModalOpen(false);
    } catch (err: any) {
      showToast(err.message || "Erro ao salvar publicação.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDuplicate = async (item: Item) => {
    try {
      await coreStore.createItem({
        name: `${item.name} (Cópia)`,
        code: `${item.code}_CP_${Math.floor(Math.random() * 1000)}`,
        description: item.description,
        categoryId: item.categoryId,
        locationId: item.locationId,
        quantity: item.quantity,
        minQuantity: item.minQuantity,
        unit: item.unit,
        supplier: item.supplier,
        price: item.price ?? null,
        imageUrl: item.imageUrl
      });
      showToast(`Publicação "${item.name}" duplicada!`, "success");
    } catch (err: any) {
      showToast(err.message || "Erro ao duplicar publicação.", "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTargetId) return;
    try {
      await coreStore.deleteItem(deleteTargetId);
      showToast("Publicação removida do estoque.", "info");
      setDeleteTargetId(null);
    } catch (err: any) {
      showToast(err.message || "Erro ao remover publicação.", "error");
    }
  };

  // Filtragem e Ordenação Reativa
  const filteredItems = items
    .filter(item => {
      const matchesLocation = selectedLocation ? item.locationId === selectedLocation : true;
      const matchesStatus = selectedStatus ? item.status === selectedStatus : true;
      return matchesLocation && matchesStatus;
    })
    .sort((a, b) => {
      if (sortBy === "NAME") return a.name.localeCompare(b.name);
      if (sortBy === "QTY_DESC") return b.quantity - a.quantity;
      if (sortBy === "QTY_ASC") return a.quantity - b.quantity;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div className="space-y-6">
      {/* Header com Ações Globais */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-100">Controle de Publicações</h1>
          <p className="text-xs text-gray-400">Gestão e acompanhamento das literaturas disponíveis no Salão do Reino.</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={() => void refreshData()} title="Atualizar">
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
          {canEditItems && (
            <Button variant="primary" onClick={handleOpenCreate} className="gap-2">
              <Plus className="w-4 h-4" />
              Nova Publicação
            </Button>
          )}
        </div>
      </div>

      {/* Painel de Filtros e Busca */}
      <Card className="bg-dark-800/80 border border-dark-700/80 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Busca por texto */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-gray-500 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Pesquisar pelo início do título..."
              className="w-full bg-dark-900 border border-dark-600/80 rounded-xl pl-9 pr-8 py-2 text-xs text-white focus:outline-none focus:border-primary-500 transition-all placeholder-gray-500"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageCursor(null);
                setPageCursors([]);
              }}
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2.5 top-2.5 text-gray-500 hover:text-white">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filtro Categoria */}
          <select
            className="bg-dark-900 border border-dark-600/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-primary-500 cursor-pointer"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPageCursor(null);
              setPageCursors([]);
            }}
          >
            <option value="">Todas as Categorias</option>
            {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>

          {/* Filtro Estante */}
          <select
            className="bg-dark-900 border border-dark-600/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-primary-500 cursor-pointer"
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
          >
            <option value="">Todas as Estantes</option>
            {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>

          {/* Filtro Status */}
          <select
            className="bg-dark-900 border border-dark-600/80 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-primary-500 cursor-pointer"
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
          >
            <option value="">Todos os Status</option>
            <option value="DISPONIVEL">Disponível</option>
            <option value="ESTOQUE_BAIXO">Estoque Baixo</option>
            <option value="INDISPONIVEL">Indisponível</option>
          </select>
        </div>

        {/* Barra Secundária: Ordenação & Alternador de Exibição */}
        <div className="flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-dark-700/60 text-xs">
          <div className="flex items-center gap-2 text-gray-400">
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary-500" />
            <span>Exibindo <strong className="text-white">{filteredItems.length}</strong> publicações nesta página</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-gray-500 text-[11px]">Ordenar por:</span>
              <select
                className="bg-dark-900 border border-dark-600/80 rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none focus:border-primary-500"
                value={sortBy}
                onChange={(e: any) => setSortBy(e.target.value)}
              >
                <option value="NEWEST">Mais Recentes</option>
                <option value="NAME">Nome (A-Z)</option>
                <option value="QTY_DESC">Quantidade (Maior)</option>
                <option value="QTY_ASC">Quantidade (Menor)</option>
              </select>
            </div>

            <div className="flex bg-dark-900 border border-dark-600/80 rounded-lg p-0.5">
              <button
                onClick={() => setViewMode("GRID")}
                className={`p-1 rounded ${viewMode === "GRID" ? 'bg-primary-500 text-white' : 'text-gray-400 hover:text-white'}`}
                title="Visualização em Grade"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewMode("TABLE")}
                className={`p-1 rounded ${viewMode === "TABLE" ? 'bg-primary-500 text-white' : 'text-gray-400 hover:text-white'}`}
                title="Visualização em Tabela"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </Card>

      {/* Conteúdo: Skeleton Loading vs Dados */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
          <Skeleton className="h-44 w-full" />
        </div>
      ) : loadError ? (
        <Card className="p-8 text-center text-red-300">
          <p className="text-sm font-semibold">{loadError}</p>
          <Button variant="outline" className="mt-4" onClick={() => void refreshData()}>Tentar novamente</Button>
        </Card>
      ) : filteredItems.length === 0 ? (
        <Card className="p-12 text-center text-gray-400 border-dashed border-dark-700">
          <p className="text-sm font-semibold mb-1">Nenhuma publicação encontrada.</p>
          <p className="text-xs text-gray-500">Tente ajustar os termos de pesquisa ou remover os filtros aplicados.</p>
        </Card>
      ) : viewMode === "GRID" ? (
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <AnimatePresence mode="popLayout">
            {filteredItems.map(item => {
              const catName = categories.find(c => c.id === item.categoryId)?.name || item.category?.name || "Geral";
              const locName = locations.find(l => l.id === item.locationId)?.name || item.location?.name || "Estante";

              return (
                <motion.div
                  layout
                  key={item.id}
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.2 }}
                  className="group bg-dark-800 border border-dark-700 hover:border-primary-500/50 rounded-2xl p-4 transition-all duration-200 hover:shadow-xl hover:shadow-primary-500/5 relative overflow-hidden flex flex-col justify-between"
                >
                  <div className={`absolute left-0 top-0 bottom-0 w-1 ${
                    item.status === 'DISPONIVEL' ? 'bg-green-500' :
                    item.status === 'ESTOQUE_BAIXO' ? 'bg-yellow-500' : 'bg-red-500'
                  }`} />

                  <div>
                    {item.imageUrl && <img src={item.imageUrl} alt={item.name} width={256} height={128} loading="lazy" className="mb-3 h-32 w-full rounded-xl object-cover" />}
                    <div className="flex justify-between items-start mb-3 pl-2">
                      <div className="min-w-0 pr-2">
                        <Link to={`/items/${item.id}`} className="font-bold text-gray-100 hover:text-primary-500 transition-colors truncate block text-sm">
                          {item.name}
                        </Link>
                        <span className="text-[10px] text-gray-500 font-mono uppercase tracking-tight">{item.code}</span>
                      </div>
                      <Badge status={item.status} />
                    </div>

                    <div className="grid grid-cols-2 gap-2 mb-4 pl-2">
                      <div className="bg-dark-900/50 rounded-xl p-2.5 border border-dark-700/50">
                        <span className="text-[9px] text-gray-500 uppercase block mb-0.5">Saldo Físico</span>
                        <span className="text-sm font-black text-gray-100">{item.quantity}</span>
                        <span className="text-[10px] text-gray-500 ml-1">un</span>
                      </div>
                      <div className="bg-dark-900/50 rounded-xl p-2.5 border border-dark-700/50">
                        <span className="text-[9px] text-gray-500 uppercase block mb-0.5">Estante</span>
                        <span className="text-[10px] font-medium text-gray-300 truncate block">{locName}</span>
                      </div>
                    </div>
                    <div className="mb-3 pl-2">
                      <Attribution
                        createdByName={item.createdByName}
                        createdAt={item.createdAt}
                        updatedByName={item.updatedByName}
                        updatedAt={item.updatedAt}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-dark-700/50 pt-3 pl-2">
                    <span className="text-[10px] text-gray-400 font-medium">{catName}</span>
                    <div className="flex gap-1">
                      <Link to={`/items/${item.id}`}>
                        <button className="p-1.5 bg-dark-700 hover:bg-dark-600 rounded-lg text-gray-300 hover:text-white transition-colors" title="Ver Detalhes">
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </Link>
                      {canEditItems && (
                        <button onClick={() => handleOpenEdit(item)} className="p-1.5 bg-dark-700 hover:bg-dark-600 rounded-lg text-gray-300 hover:text-white transition-colors" title="Editar">
                          <Plus className="w-3.5 h-3.5 rotate-45 scale-75" />
                        </button>
                      )}
                      {canEditItems && (
                        <button onClick={() => handleDuplicate(item)} className="p-1.5 bg-primary-500/10 hover:bg-primary-500/20 rounded-lg text-primary-400 transition-colors" title="Duplicar">
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {canDeleteItems && (
                        <button onClick={() => setDeleteTargetId(item.id)} className="p-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-red-400 transition-colors" title="Remover">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </motion.div>
      ) : (
        <Card className="p-0 overflow-hidden border border-dark-700">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-dark-900/80 text-gray-400 font-semibold border-b border-dark-700">
                <tr>
                  <th className="p-3.5">Símbolo</th>
                  <th className="p-3.5">Título da Publicação</th>
                  <th className="p-3.5">Categoria</th>
                  <th className="p-3.5">Estante</th>
                  <th className="p-3.5 text-center">Quantidade</th>
                  <th className="p-3.5">Situação</th>
                  <th className="p-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-700/50 text-gray-300">
                {filteredItems.map(item => {
                  const catName = categories.find(c => c.id === item.categoryId)?.name || item.category?.name || "Geral";
                  const locName = locations.find(l => l.id === item.locationId)?.name || item.location?.name || "Estante";

                  return (
                    <tr key={item.id} className="hover:bg-dark-700/30 transition-colors">
                      <td className="p-3.5 font-mono font-bold text-primary-500">{item.code}</td>
                      <td className="p-3.5 font-medium text-gray-100">
                        <Link to={`/items/${item.id}`} className="hover:text-primary-400 transition-colors">
                          {item.name}
                        </Link>
                        <Attribution
                          createdByName={item.createdByName}
                          createdAt={item.createdAt}
                          updatedByName={item.updatedByName}
                          updatedAt={item.updatedAt}
                        />
                      </td>
                      <td className="p-3.5 text-gray-400">{catName}</td>
                      <td className="p-3.5 text-gray-400">{locName}</td>
                      <td className="p-3.5 text-center font-mono font-bold text-white">{item.quantity}</td>
                      <td className="p-3.5"><Badge status={item.status} /></td>
                      <td className="p-3.5 text-right">
                        <div className="flex justify-end gap-1">
                          <Link to={`/items/${item.id}`}>
                            <button className="p-1.5 bg-dark-700 hover:bg-dark-600 rounded-lg text-gray-300 transition-colors" title="Detalhes"><Eye className="w-3.5 h-3.5" /></button>
                          </Link>
                          {canEditItems && <button onClick={() => handleOpenEdit(item)} className="p-1.5 bg-dark-700 hover:bg-dark-600 rounded-lg text-gray-300 transition-colors" title="Editar"><Plus className="w-3.5 h-3.5 rotate-45 scale-75" /></button>}
                          {canEditItems && <button onClick={() => handleDuplicate(item)} className="p-1.5 bg-primary-500/10 hover:bg-primary-500/20 rounded-lg text-primary-400 transition-colors" title="Duplicar"><Copy className="w-3.5 h-3.5" /></button>}
                          {canDeleteItems && <button onClick={() => setDeleteTargetId(item.id)} className="p-1.5 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-red-400 transition-colors" title="Excluir"><Trash2 className="w-3.5 h-3.5" /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <div className="flex items-center justify-between text-xs text-gray-400">
        <Button variant="outline" size="sm" disabled={pageCursors.length === 0 || loading} onClick={goToPreviousPage}>Página anterior</Button>
        <span>Página {pageCursors.length + 1}</span>
        <Button variant="outline" size="sm" disabled={!hasMore || loading} onClick={goToNextPage}>Próxima página</Button>
      </div>

      {/* Modal de Formulário Completo com Validação */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={modalTitle}
        onConfirm={handleSave}
        confirmText="Salvar Publicação"
        isLoading={isSaving}
      >
        <div className="space-y-3.5">
          <Input
            label="Título da Publicação *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Ex: O que a Bíblia ensina?"
            error={formErrors.name}
          />
          <Input
            label="Símbolo / Código *"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            placeholder="Ex: bh"
            error={formErrors.code}
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Categoria *"
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              error={formErrors.categoryId}
            >
              {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>

            <Select
              label="Estante / Localização *"
              value={form.locationId}
              onChange={(e) => setForm({ ...form, locationId: e.target.value })}
              error={formErrors.locationId}
            >
              {locations.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Quantidade *"
              type="number"
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: Math.max(0, parseInt(e.target.value) || 0) })}
              error={formErrors.quantity}
            />
            <Input
              label="Alerta Mínimo *"
              type="number"
              value={form.minQuantity}
              onChange={(e) => setForm({ ...form, minQuantity: Math.max(0, parseInt(e.target.value) || 0) })}
              error={formErrors.minQuantity}
            />
            <Input
              label="Unidade"
              value={form.unit}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="exemplares"
            />
          </div>

          <Input
            label="Origem / Fornecedor"
            value={form.supplier}
            onChange={(e) => setForm({ ...form, supplier: e.target.value })}
            placeholder="Ex: Betel"
          />

          <Input
            label="Preço (opcional)"
            type="number"
            min="0"
            step="0.01"
            value={form.price}
            onChange={(e) => setForm({ ...form, price: e.target.value })}
            error={formErrors.price}
          />

          <div className="space-y-2">
            <Input
              label="Imagem (até 5 MB)"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
            />
            {(imagePreview || form.imageUrl) && (
              <img src={imagePreview || form.imageUrl} alt="Pré-visualização da publicação" className="h-36 w-full rounded-xl object-cover" />
            )}
          </div>

          <Textarea
            label="Observações / Idioma"
            rows={2}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Idiomas ou detalhes específicos..."
          />
        </div>
      </Modal>

      {/* Modal de Confirmação de Exclusão */}
      <Modal
        isOpen={!!deleteTargetId}
        onClose={() => setDeleteTargetId(null)}
        title="Confirmar Exclusão"
        onConfirm={confirmDelete}
        confirmText="Excluir Definitivamente"
        confirmVariant="danger"
      >
        <p className="leading-relaxed">
          Tem certeza que deseja remover esta publicação do banco de dados?
          Esta ação é permanente e removerá o item do inventário do Salão do Reino.
        </p>
      </Modal>
    </div>
  );
};
