import { Check, Edit2, MapPin, Plus, Tag, Trash2, X } from "lucide-react";
import { useState } from "react";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import { coreStore } from "@/services/api.js";
import {
  Attribution,
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  useConfirm,
  useToast,
} from "@/shared/components";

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
