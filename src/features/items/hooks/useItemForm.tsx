import { useState } from "react";

import { coreStore } from "@/services/api.js";
import { useConfirm, useToast } from "@/shared/components";
import type { Category, Item, Location } from "@/shared/types";

import type { ItemFormValues } from "../components/ItemFormModal.js";
import { generateNewItemCode } from "../utils/itemsPageSettings.js";

type Confirm = ReturnType<typeof useConfirm>["confirm"];
type ShowToast = ReturnType<typeof useToast>["showToast"];

interface UseItemFormOptions {
  categories: Category[];
  locations: Location[];
  items: Item[];
  confirm: Confirm;
  showToast: ShowToast;
}

const emptyForm: ItemFormValues = {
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
};

export function useItemForm({ categories, locations, items, confirm, showToast }: UseItemFormOptions) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalTitle, setModalTitle] = useState("Registrar Nova Publicação");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<ItemFormValues>(emptyForm);
  const [formBaseline, setFormBaseline] = useState(form);
  const [editRevision, setEditRevision] = useState<string | undefined>();

  const handleOpenCreate = () => {
    setModalTitle("Registrar nova publicação");
    setEditRevision(undefined);
    setFormErrors({});
    const newForm = {
      ...emptyForm,
      code: generateNewItemCode(),
      categoryId: categories[0]?.id || "",
      locationId: locations[0]?.id || "",
      quantity: 10,
      minQuantity: 5,
    };
    setForm(newForm);
    setFormBaseline(newForm);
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
    };
    setForm(editForm);
    setFormBaseline(editForm);
    setIsModalOpen(true);
  };

  const handleRequestClose = async () => {
    if (isSaving) return;
    const hasUnsavedChanges = JSON.stringify(form) !== JSON.stringify(formBaseline);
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
    const normalizedCode = form.code.trim().toLocaleLowerCase("pt-BR");
    if (
      normalizedCode &&
      items.some(
        (item) => item.id !== form.id && item.code.trim().toLocaleLowerCase("pt-BR") === normalizedCode
      )
    ) {
      errors.code = "Este código/símbolo já está em uso.";
    }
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
    if (!Number.isSafeInteger(form.quantity) || form.quantity < 0 || form.quantity > 1_000_000_000) {
      errors.quantity = "Informe uma quantidade inteira entre 0 e 1.000.000.000.";
    }
    if (!Number.isSafeInteger(form.minQuantity) || form.minQuantity < 0 || form.minQuantity > 1_000_000_000) {
      errors.minQuantity = "Informe um alerta inteiro entre 0 e 1.000.000.000.";
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const persistForm = async () => {
    setIsSaving(true);
    try {
      if (form.id) {
        await coreStore.updateItem(form.id, form, editRevision);
        showToast("Publicação atualizada com sucesso!", "success");
      } else {
        await coreStore.createItem(form);
        showToast("Nova publicação cadastrada no banco de dados!", "success");
      }
      setIsModalOpen(false);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Erro ao salvar publicação.", "error");
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async () => {
    if (!validateForm()) return;

    if (!form.id) {
      await persistForm().catch(() => {});
      return;
    }

    await confirm({
      title: "Salvar alterações",
      description: (
        <>
          As alterações em <strong className="text-ink">{form.name || "esta publicação"}</strong> serão
          aplicadas ao inventário.
        </>
      ),
      confirmText: "Salvar alterações",
      variant: "primary",
      onConfirm: persistForm,
    });
  };

  return {
    form,
    formErrors,
    handleOpenCreate,
    handleOpenEdit,
    handleRequestClose,
    handleSave,
    isModalOpen,
    isSaving,
    modalTitle,
    onChange: (updates: Partial<ItemFormValues>) => setForm((current) => ({ ...current, ...updates })),
  };
}
