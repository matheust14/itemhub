import { type ChangeEvent, useEffect, useState } from "react";

import { coreStore } from "@/services/api.js";
import { validateItemImage } from "@/services/storage.js";
import { useConfirm, useToast } from "@/shared/components";
import type { Category, Item, Location } from "@/shared/types";

import type { ItemFormValues } from "../components/ItemFormModal.js";
import { generateNewItemCode } from "../utils/itemsPageSettings.js";

type Confirm = ReturnType<typeof useConfirm>["confirm"];
type ShowToast = ReturnType<typeof useToast>["showToast"];

interface UseItemFormOptions {
  categories: Category[];
  locations: Location[];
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
  price: "",
  imageUrl: "",
};

export function useItemForm({ categories, locations, confirm, showToast }: UseItemFormOptions) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalTitle, setModalTitle] = useState("Registrar Nova Publicação");
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [form, setForm] = useState<ItemFormValues>(emptyForm);
  const [formBaseline, setFormBaseline] = useState(form);
  const [editRevision, setEditRevision] = useState<string | undefined>();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return;
    }
    const preview = URL.createObjectURL(imageFile);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [imageFile]);

  const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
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
      ...emptyForm,
      code: generateNewItemCode(),
      categoryId: categories[0]?.id || "",
      locationId: locations[0]?.id || "",
      quantity: 10,
      minQuantity: 5,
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
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Erro ao salvar publicação.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  return {
    form,
    formErrors,
    handleImageChange,
    handleOpenCreate,
    handleOpenEdit,
    handleRequestClose,
    handleSave,
    imagePreview,
    isModalOpen,
    isSaving,
    modalTitle,
    onChange: (updates: Partial<ItemFormValues>) => setForm((current) => ({ ...current, ...updates })),
  };
}
