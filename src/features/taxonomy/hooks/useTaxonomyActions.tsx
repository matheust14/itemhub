import { type FormEvent, useState } from "react";

import { coreStore } from "@/services/api.js";
import { useConfirm, useToast } from "@/shared/components";
import type { Category, Location } from "@/shared/types";

type Confirm = ReturnType<typeof useConfirm>["confirm"];
type ShowToast = ReturnType<typeof useToast>["showToast"];

interface UseTaxonomyActionsOptions {
  categories: Category[];
  locations: Location[];
  confirm: Confirm;
  showToast: ShowToast;
}

export function useTaxonomyActions({ categories, locations, confirm, showToast }: UseTaxonomyActionsOptions) {
  const [newCat, setNewCat] = useState("");
  const [newLoc, setNewLoc] = useState("");
  const [savingAction, setSavingAction] = useState<string | null>(null);
  const [editingCat, setEditingCat] = useState<{ id: string; name: string } | null>(null);
  const [editingLoc, setEditingLoc] = useState<{ id: string; name: string } | null>(null);

  const handleAddCat = async (event: FormEvent) => {
    event.preventDefault();
    if (!newCat.trim() || savingAction) return;
    setSavingAction("category");
    try {
      await coreStore.addCategory(newCat.trim());
      showToast(`Categoria "${newCat.trim()}" adicionada!`, "success");
      setNewCat("");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Erro ao adicionar categoria.", "error");
    } finally {
      setSavingAction(null);
    }
  };

  const handleAddLoc = async (event: FormEvent) => {
    event.preventDefault();
    if (!newLoc.trim() || savingAction) return;
    setSavingAction("location");
    try {
      await coreStore.addLocation(newLoc.trim());
      showToast(`Estante "${newLoc.trim()}" adicionada!`, "success");
      setNewLoc("");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Erro ao adicionar localização.", "error");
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
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Erro ao editar categoria.", "error");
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
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Erro ao editar localização.", "error");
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

  return {
    newCat,
    setNewCat,
    newLoc,
    setNewLoc,
    savingAction,
    editingCat,
    setEditingCat,
    editingLoc,
    setEditingLoc,
    handleAddCat,
    handleAddLoc,
    handleEditCat,
    handleEditLoc,
    cancelEditCat,
    cancelEditLoc,
    requestDeleteTaxonomy,
  };
}
