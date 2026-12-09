import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { AnimatePresence, motion } from "framer-motion";
import { LayoutGrid, List, Package, Plus, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import { useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { usePullToRefresh } from "@/hooks/usePullToRefresh.js";
import { coreStore } from "@/services/api.js";
import { validateItemImage } from "@/services/storage.js";
import {
  Button,
  Card,
  CardGridSkeleton,
  EmptyState,
  Input,
  Select,
  TableSkeleton,
  useConfirm,
  useToast,
} from "@/shared/components";
import type { Item } from "@/shared/types";

import { ItemCard } from "../components/ItemCard.js";
import { ItemFormModal } from "../components/ItemFormModal.js";
import { ItemsTable } from "../components/ItemsTable.js";
import { subscribeItemsPage } from "../services/items.js";

type ItemsSort = "NEWEST" | "NAME" | "QTY_DESC" | "QTY_ASC";
type ItemsStatus = "" | "DISPONIVEL" | "ESTOQUE_BAIXO" | "INDISPONIVEL";

interface ItemsViewSettings {
  search: string;
  category: string;
  location: string;
  status: ItemsStatus;
  sortBy: ItemsSort;
  viewMode: "GRID" | "TABLE";
}

function readItemsViewSettings(uid?: string): ItemsViewSettings {
  const defaults: ItemsViewSettings = {
    search: "",
    category: "",
    location: "",
    status: "",
    sortBy: "NEWEST",
    viewMode: "GRID",
  };
  if (!uid) return defaults;
  try {
    const stored = JSON.parse(
      localStorage.getItem(`itemhub-items-view:${uid}`) || "{}"
    ) as Partial<ItemsViewSettings>;
    return {
      ...defaults,
      ...stored,
      status: ["DISPONIVEL", "ESTOQUE_BAIXO", "INDISPONIVEL"].includes(stored.status || "")
        ? stored.status!
        : "",
      sortBy: ["NEWEST", "NAME", "QTY_DESC", "QTY_ASC"].includes(stored.sortBy || "")
        ? stored.sortBy!
        : "NEWEST",
      viewMode: stored.viewMode === "TABLE" ? "TABLE" : "GRID",
    };
  } catch (error) {
    console.warn("Não foi possível carregar as preferências de publicações:", error);
    return defaults;
  }
}

function generateNewItemCode() {
  return `PUB-${Math.floor(1000 + Math.random() * 9000)}`;
}

function generateDuplicateItemCode(code: string) {
  return `${code}_CP_${Math.floor(Math.random() * 1000)}`;
}

export const Items: React.FC = () => {
  const { user } = useAuth();
  const canEditItems = usePermission("edit");
  const canDeleteItems = usePermission("delete");
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const { categories, locations, error: taxonomyError, retry: retryTaxonomy } = useTaxonomy();
  const { isMobile } = useDevice();
  const [searchParams] = useSearchParams();
  const [savedView] = useState(() => readItemsViewSettings(user?.uid));
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursor, setPageCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursors, setPageCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([]);

  const [search, setSearch] = useState(() => searchParams.get("q") || savedView.search);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(savedView.category);
  const [selectedLocation, setSelectedLocation] = useState(savedView.location);
  const [selectedStatus, setSelectedStatus] = useState<ItemsStatus>(() => {
    const status = searchParams.get("status") || savedView.status;
    return ["DISPONIVEL", "ESTOQUE_BAIXO", "INDISPONIVEL"].includes(status) ? (status as ItemsStatus) : "";
  });
  const [sortBy, setSortBy] = useState<ItemsSort>(savedView.sortBy);
  const [viewMode, setViewMode] = useState<"GRID" | "TABLE">(savedView.viewMode);
  const [quickActionItemId, setQuickActionItemId] = useState("");
  const [quickQuantities, setQuickQuantities] = useState<Record<string, number>>({});
  const [expandedQuickActionsItemId, setExpandedQuickActionsItemId] = useState("");
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
  const longPressTimer = useRef<number | null>(null);
  const longPressActivatedItemId = useRef<string | null>(null);
  const touchStartPosition = useRef<{ x: number; y: number } | null>(null);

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
    imageUrl: "",
  });
  const [formBaseline, setFormBaseline] = useState(form);
  const [editRevision, setEditRevision] = useState<string | undefined>();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setSelectedItemIds([]);
    setIsSelectionMode(false);
  }, [pageCursor, debouncedSearch, selectedCategory, selectedLocation, selectedStatus, refreshKey]);

  useEffect(() => {
    const status = searchParams.get("status") || "";
    if (["DISPONIVEL", "ESTOQUE_BAIXO", "INDISPONIVEL"].includes(status)) {
      setSelectedStatus(status as ItemsStatus);
      setPageCursor(null);
      setPageCursors([]);
    }
  }, [searchParams]);

  useEffect(() => {
    const query = searchParams.get("q");
    if (query === null) return;
    setSearch(query);
    setDebouncedSearch(query);
    setPageCursor(null);
    setPageCursors([]);
  }, [searchParams]);

  useEffect(() => {
    if (!user?.uid) return;
    try {
      localStorage.setItem(
        `itemhub-items-view:${user.uid}`,
        JSON.stringify({
          search,
          category: selectedCategory,
          location: selectedLocation,
          status: selectedStatus,
          sortBy,
          viewMode,
        } satisfies ItemsViewSettings)
      );
    } catch (error) {
      console.warn("Não foi possível salvar as preferências de publicações:", error);
    }
  }, [user?.uid, search, selectedCategory, selectedLocation, selectedStatus, sortBy, viewMode]);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    const unsubscribe = subscribeItemsPage(
      {
        categoryId: selectedCategory || undefined,
        locationId: selectedLocation || undefined,
        status: selectedStatus || undefined,
        namePrefix: debouncedSearch || undefined,
      },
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
  }, [pageCursor, refreshKey, debouncedSearch, selectedCategory, selectedLocation, selectedStatus]);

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
    retryTaxonomy();
  };
  const pullHandlers = usePullToRefresh(() => {
    void refreshData();
  });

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
    setModalTitle("Registrar nova publicação");
    setEditRevision(undefined);
    setFormErrors({});
    const newForm = {
      id: "",
      name: "",
      code: generateNewItemCode(),
      description: "",
      categoryId: categories[0]?.id || "",
      locationId: locations[0]?.id || "",
      quantity: 10,
      minQuantity: 5,
      unit: "exemplares",
      supplier: "Betel",
      price: "",
      imageUrl: "",
    };
    setForm(newForm);
    setFormBaseline(newForm);
    setImageFile(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: Item) => {
    setModalTitle("Editar publicação");
    setEditRevision(item.revision);
    setFormErrors({});
    const editForm = {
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
      imageUrl: item.imageUrl || "",
    };
    setForm(editForm);
    setFormBaseline(editForm);
    setImageFile(null);
    setIsModalOpen(true);
  };

  const handleRequestClose = async () => {
    if (isSaving) return;
    const hasUnsavedChanges = JSON.stringify(form) !== JSON.stringify(formBaseline) || Boolean(imageFile);
    if (!hasUnsavedChanges) {
      setIsModalOpen(false);
      return;
    }

    const accepted = await confirm({
      title: "Descartar alterações?",
      description: (
        <>
          As alterações não salvas de <strong className="text-ink">{form.name || "esta publicação"}</strong>{" "}
          serão perdidas.
        </>
      ),
      confirmText: "Descartar alterações",
      variant: "danger",
    });
    if (accepted) setIsModalOpen(false);
  };

  const validateForm = () => {
    const errors: Record<string, string> = {};
    if (!form.name.trim()) errors.name = "O título é obrigatório.";
    if (!form.code.trim()) errors.code = "O código/símbolo é obrigatório.";
    if (!form.categoryId) {
      errors.categoryId =
        categories.length === 0
          ? "Cadastre ao menos uma categoria antes de criar uma publicação."
          : "Selecione uma categoria.";
    }
    if (!form.locationId) {
      errors.locationId =
        locations.length === 0
          ? "Cadastre ao menos uma estante antes de criar uma publicação."
          : "Selecione uma localização.";
    }
    if (form.quantity < 0) errors.quantity = "Quantidade não pode ser negativa.";
    if (form.minQuantity < 0) errors.minQuantity = "Alerta mínimo não pode ser negativo.";
    if (form.price !== "" && (!Number.isFinite(Number(form.price)) || Number(form.price) < 0)) {
      errors.price = "Informe um preço válido.";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      if (form.id) {
        await coreStore.updateItem(
          form.id,
          {
            ...form,
            price: form.price === "" ? null : Number(form.price),
          },
          imageFile || undefined,
          editRevision
        );
        showToast("Publicação atualizada com sucesso!", "success");
      } else {
        await coreStore.createItem(
          {
            ...form,
            price: form.price === "" ? null : Number(form.price),
          },
          imageFile || undefined
        );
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
        code: generateDuplicateItemCode(item.code),
        description: item.description,
        categoryId: item.categoryId,
        locationId: item.locationId,
        quantity: item.quantity,
        minQuantity: item.minQuantity,
        unit: item.unit,
        supplier: item.supplier,
        price: item.price ?? null,
        imageUrl: item.imageUrl,
      });
      showToast(`Publicação "${item.name}" duplicada!`, "success");
    } catch (err: any) {
      showToast(err.message || "Erro ao duplicar publicação.", "error");
    }
  };

  const requestDeleteItem = async (item: Item) => {
    await confirm({
      title: "Excluir item",
      description: (
        <>
          A publicação <strong className="text-ink">{item.name}</strong> será removida permanentemente do
          inventário.
        </>
      ),
      confirmText: "Excluir item",
      variant: "danger",
      onConfirm: async () => {
        await coreStore.deleteItem(item.id);
        showToast(`Publicação "${item.name}" removida do estoque.`, "success");
      },
    });
  };

  const handleQuickMovement = async (item: Item, type: "ENTRADA" | "SAIDA") => {
    const quantity = Math.max(1, Math.floor(quickQuantities[item.id] || 1));
    if (type === "SAIDA") {
      if (quantity > item.quantity) {
        showToast("A saída não pode ser maior que o saldo disponível.", "error");
        return;
      }
      const accepted = await confirm({
        title: `Confirmar saída de ${quantity}`,
        description: (
          <>
            Será registrada uma saída de{" "}
            <strong className="text-ink">
              {quantity} {item.unit}
            </strong>{" "}
            para <strong className="text-ink">{item.name}</strong>.
          </>
        ),
        confirmText: "Registrar saída",
        variant: "danger",
      });
      if (!accepted) return;
    }

    const optimisticQuantity = type === "ENTRADA" ? item.quantity + quantity : item.quantity - quantity;
    const nextStatus: Item["status"] =
      optimisticQuantity <= 0
        ? "INDISPONIVEL"
        : optimisticQuantity <= item.minQuantity
          ? "ESTOQUE_BAIXO"
          : "DISPONIVEL";
    setItems((current) =>
      current.map((entry) =>
        entry.id === item.id ? { ...entry, quantity: optimisticQuantity, status: nextStatus } : entry
      )
    );
    setQuickActionItemId(item.id);
    try {
      await coreStore.registerStockMovement(item.id, quantity, type, "Ação rápida no cartão");
      showToast(type === "ENTRADA" ? "Entrada registrada." : "Saída registrada.", "success");
    } catch (error) {
      setRefreshKey((current) => current + 1);
      showToast(
        error instanceof Error ? error.message : "Não foi possível registrar a movimentação.",
        "error"
      );
    } finally {
      setQuickActionItemId("");
    }
  };

  const toggleItemSelection = (itemId: string) => {
    setIsSelectionMode(true);
    setSelectedItemIds((current) =>
      current.includes(itemId) ? current.filter((id) => id !== itemId) : [...current, itemId]
    );
  };

  const clearLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const beginCardLongPress = (event: React.TouchEvent<HTMLDivElement>, itemId: string) => {
    clearLongPress();
    const target = event.target as HTMLElement;
    if (target.closest("a, button, input, textarea, select")) return;
    const touch = event.touches[0];
    touchStartPosition.current = { x: touch.clientX, y: touch.clientY };
    longPressTimer.current = window.setTimeout(() => {
      longPressActivatedItemId.current = itemId;
      toggleItemSelection(itemId);
    }, 550);
  };

  const moveCardTouch = (event: React.TouchEvent<HTMLDivElement>, itemId: string) => {
    const start = touchStartPosition.current;
    const touch = event.touches[0];
    if (!start) return;
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) > 10 || Math.abs(deltaY) > 10) {
      clearLongPress();
    }
    if (isMobile && Math.abs(deltaX) > 70 && Math.abs(deltaY) < 50) {
      setExpandedQuickActionsItemId(deltaX < 0 ? itemId : "");
      touchStartPosition.current = null;
    }
  };

  const endCardTouch = (itemId: string) => {
    clearLongPress();
    touchStartPosition.current = null;
    window.setTimeout(() => {
      if (longPressActivatedItemId.current === itemId) longPressActivatedItemId.current = null;
    }, 700);
  };

  const filteredItems = items
    .filter((item) => {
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
  const selectedItems = items.filter((item) => selectedItemIds.includes(item.id));

  const handleBulkMovement = async (type: "ENTRADA" | "SAIDA") => {
    if (!selectedItems.length) return;
    if (type === "SAIDA") {
      const accepted = await confirm({
        title: `Confirmar saída para ${selectedItems.length} itens`,
        description: (
          <>
            Será registrada uma saída de <strong className="text-ink">1 unidade</strong> para cada item
            selecionado:{" "}
            <strong className="text-ink">
              {selectedItems
                .slice(0, 3)
                .map((item) => item.name)
                .join(", ")}
              {selectedItems.length > 3 ? ` e mais ${selectedItems.length - 3}` : ""}
            </strong>
            .
          </>
        ),
        confirmText: "Registrar saída em lote",
        variant: "danger",
      });
      if (!accepted) return;
    }

    setQuickActionItemId("bulk");
    const results = await Promise.allSettled(
      selectedItems.map((item) =>
        Promise.resolve().then(() => coreStore.registerStockMovement(item.id, 1, type, "Ação em lote"))
      )
    );
    const failedIds = results.flatMap((result, index) =>
      result.status === "rejected" ? [selectedItems[index].id] : []
    );
    const succeededCount = results.length - failedIds.length;
    if (failedIds.length) {
      console.error(
        "Algumas movimentações em lote falharam.",
        results.filter((result) => result.status === "rejected")
      );
      setSelectedItemIds(failedIds);
      showToast(
        `Registradas ${succeededCount}; falharam ${failedIds.length}. Os itens com falha continuam selecionados.`,
        "warning"
      );
    } else {
      setSelectedItemIds([]);
      setIsSelectionMode(false);
      showToast(`Movimentação registrada para ${succeededCount} itens.`, "success");
    }
    setQuickActionItemId("");
  };

  return (
    <div className="space-y-6" {...pullHandlers}>
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink">Controle de publicações</h1>
          <p className="text-xs text-ink-secondary mt-1">
            Gestão e acompanhamento das literaturas disponíveis no Salão do Reino.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => void refreshData()}
            title="Atualizar"
            aria-label="Atualizar"
          >
            <RefreshCw className="w-4 h-4" />
          </Button>
          {canEditItems && (
            <Button variant="primary" size="md" onClick={handleOpenCreate}>
              <Plus className="w-4 h-4" />
              Nova publicação
            </Button>
          )}
        </div>
      </div>

      <Card className="p-4 sm:p-5 space-y-4">
        {taxonomyError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 text-xs text-danger"
          >
            <span>{taxonomyError}</span>
            <Button size="sm" variant="secondary" onClick={retryTaxonomy}>
              Tentar carregar categorias e estantes novamente
            </Button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2">
            <Input
              type="text"
              placeholder="Pesquisar pelo início do título..."
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              aria-label="Pesquisar publicações"
              icon={<Search className="w-4 h-4" />}
              rightElement={
                search ? (
                  <button
                    type="button"
                    onClick={() => setSearch("")}
                    aria-label="Limpar busca"
                    className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : undefined
              }
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageCursor(null);
                setPageCursors([]);
              }}
            />
          </div>

          <Select
            aria-label="Filtrar por categoria"
            value={selectedCategory}
            onChange={(e) => {
              setSelectedCategory(e.target.value);
              setPageCursor(null);
              setPageCursors([]);
            }}
          >
            <option value="">Todas as categorias</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filtrar por estante"
            value={selectedLocation}
            onChange={(e) => {
              setSelectedLocation(e.target.value);
              setPageCursor(null);
              setPageCursors([]);
            }}
          >
            <option value="">Todas as estantes</option>
            {locations.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </Select>

          <Select
            aria-label="Filtrar por situação"
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value as ItemsStatus);
              setPageCursor(null);
              setPageCursors([]);
            }}
          >
            <option value="">Todos os status</option>
            <option value="DISPONIVEL">Disponível</option>
            <option value="ESTOQUE_BAIXO">Estoque baixo</option>
            <option value="INDISPONIVEL">Indisponível</option>
          </Select>
        </div>

        <div className="flex flex-wrap justify-between items-center gap-3 pt-3 border-t border-line text-xs">
          <div className="flex items-center gap-2 text-ink-secondary">
            <SlidersHorizontal className="w-3.5 h-3.5 text-primary-text" />
            <span>
              Exibindo <strong className="text-ink tabular-nums">{filteredItems.length}</strong> publicações
              nesta página
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-ink-muted text-xs hidden sm:inline">Ordenar:</span>
              <Select
                aria-label="Ordenar publicações"
                className="min-h-[36px] py-1 text-xs w-auto"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as ItemsSort)}
              >
                <option value="NEWEST">Mais recentes</option>
                <option value="NAME">Nome (A-Z)</option>
                <option value="QTY_DESC">Maior quantidade</option>
                <option value="QTY_ASC">Menor quantidade</option>
              </Select>
            </div>

            {!isMobile && (
              <div className="flex bg-surface-muted border border-line rounded-xl p-1 gap-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("GRID")}
                  className={`p-1.5 rounded-lg motion-fast ${
                    viewMode === "GRID"
                      ? "bg-surface text-primary-text shadow-ih-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                  title="Visualização em grade"
                  aria-label="Visualização em grade"
                  aria-pressed={viewMode === "GRID"}
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("TABLE")}
                  className={`p-1.5 rounded-lg motion-fast ${
                    viewMode === "TABLE"
                      ? "bg-surface text-primary-text shadow-ih-xs"
                      : "text-ink-muted hover:text-ink"
                  }`}
                  title="Visualização em tabela"
                  aria-label="Visualização em tabela"
                  aria-pressed={viewMode === "TABLE"}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </Card>

      {canEditItems && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 shadow-ih-xs">
          <div className="text-xs text-ink-secondary">
            {selectedItemIds.length
              ? `${selectedItemIds.length} item(ns) selecionado(s)`
              : isSelectionMode
                ? "Toque nos itens para selecionar"
                : "Selecione itens para movimentação em lote"}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setIsSelectionMode((active) => !active);
                setSelectedItemIds([]);
              }}
            >
              {isSelectionMode ? "Cancelar seleção" : "Selecionar"}
            </Button>
            {isSelectionMode && filteredItems.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelectedItemIds(filteredItems.map((item) => item.id))}
              >
                Selecionar página
              </Button>
            )}
            {selectedItems.length > 0 && (
              <>
                <Button
                  variant="success"
                  size="sm"
                  disabled={Boolean(quickActionItemId)}
                  isLoading={quickActionItemId === "bulk"}
                  onClick={() => void handleBulkMovement("ENTRADA")}
                >
                  Entrada +1
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={Boolean(quickActionItemId)}
                  isLoading={quickActionItemId === "bulk"}
                  onClick={() => void handleBulkMovement("SAIDA")}
                >
                  Saída −1
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {loading ? (
        viewMode === "TABLE" && !isMobile ? (
          <TableSkeleton rows={6} columns={7} />
        ) : (
          <CardGridSkeleton count={6} />
        )
      ) : loadError ? (
        <Card className="p-8 text-center">
          <p className="text-sm font-medium text-danger">{loadError}</p>
          <Button variant="outline" className="mt-4" onClick={() => void refreshData()}>
            Tentar novamente
          </Button>
        </Card>
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={<Package className="w-5 h-5" />}
          title="Nenhuma publicação encontrada"
          description="Ajuste os termos de pesquisa ou remova os filtros aplicados."
          action={
            canEditItems ? (
              <Button variant="primary" size="sm" onClick={handleOpenCreate}>
                <Plus className="w-4 h-4" /> Nova publicação
              </Button>
            ) : undefined
          }
        />
      ) : viewMode === "GRID" || isMobile ? (
        <motion.div layout className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          <AnimatePresence mode="popLayout">
            {filteredItems.map((item) => (
              <ItemCard
                key={item.id}
                item={item}
                categoryName={
                  categories.find((category) => category.id === item.categoryId)?.name ||
                  item.category?.name ||
                  "Geral"
                }
                locationName={
                  locations.find((location) => location.id === item.locationId)?.name ||
                  item.location?.name ||
                  "Estante"
                }
                canEditItems={canEditItems}
                canDeleteItems={canDeleteItems}
                isMobile={isMobile}
                isSelectionMode={isSelectionMode}
                isSelected={selectedItemIds.includes(item.id)}
                isQuickActionsExpanded={expandedQuickActionsItemId === item.id}
                quickQuantity={quickQuantities[item.id] ?? 1}
                quickActionDisabled={Boolean(quickActionItemId)}
                onToggleSelection={() => toggleItemSelection(item.id)}
                onTouchStart={(event) => beginCardLongPress(event, item.id)}
                onTouchMove={(event) => moveCardTouch(event, item.id)}
                onTouchEnd={() => endCardTouch(item.id)}
                onTouchCancel={() => {
                  clearLongPress();
                  touchStartPosition.current = null;
                }}
                onClickCapture={(event) => {
                  if (longPressActivatedItemId.current === item.id) {
                    event.preventDefault();
                    event.stopPropagation();
                    longPressActivatedItemId.current = null;
                    return;
                  }
                  const target = event.target as HTMLElement;
                  if (isSelectionMode && !target.closest("button, input, textarea, select")) {
                    event.preventDefault();
                    event.stopPropagation();
                    toggleItemSelection(item.id);
                  }
                }}
                onToggleQuickActions={() =>
                  setExpandedQuickActionsItemId((current) => (current === item.id ? "" : item.id))
                }
                onQuickQuantityChange={(quantity) =>
                  setQuickQuantities((current) => ({ ...current, [item.id]: quantity }))
                }
                onQuickMovement={(type) => void handleQuickMovement(item, type)}
                onOpenEdit={() => handleOpenEdit(item)}
                onDuplicate={() => void handleDuplicate(item)}
                onDelete={() => void requestDeleteItem(item)}
              />
            ))}
          </AnimatePresence>
        </motion.div>
      ) : (
        <ItemsTable
          items={filteredItems}
          categories={categories}
          locations={locations}
          canEditItems={canEditItems}
          canDeleteItems={canDeleteItems}
          onOpenEdit={handleOpenEdit}
          onDuplicate={(item) => void handleDuplicate(item)}
          onDelete={(item) => void requestDeleteItem(item)}
        />
      )}

      <div className="flex items-center justify-between text-xs text-ink-secondary">
        <Button
          variant="outline"
          size="sm"
          disabled={pageCursors.length === 0 || loading}
          onClick={goToPreviousPage}
        >
          Página anterior
        </Button>
        <span className="tabular-nums font-medium">Página {pageCursors.length + 1}</span>
        <Button variant="outline" size="sm" disabled={!hasMore || loading} onClick={goToNextPage}>
          Próxima página
        </Button>
      </div>

      {canEditItems && (
        <button
          type="button"
          onClick={handleOpenCreate}
          aria-label="Nova publicação"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] right-5 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-primary hover:bg-primary-hover text-white shadow-ih-lg md:hidden motion-fast"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      <ItemFormModal
        isOpen={isModalOpen}
        onClose={() => void handleRequestClose()}
        isSaving={isSaving}
        title={modalTitle}
        onSave={handleSave}
        form={form}
        errors={formErrors}
        categories={categories}
        locations={locations}
        imagePreview={imagePreview}
        onChange={(updates) => setForm((current) => ({ ...current, ...updates }))}
        onImageChange={handleImageChange}
      />

      {dialog}
    </div>
  );
};
