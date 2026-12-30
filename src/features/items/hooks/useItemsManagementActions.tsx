import { coreStore } from "@/services/api.js";
import { useConfirm, useToast } from "@/shared/components";
import type { Item } from "@/shared/types";

import { generateDuplicateItemCode } from "../utils/itemsPageSettings.js";

type Confirm = ReturnType<typeof useConfirm>["confirm"];
type ShowToast = ReturnType<typeof useToast>["showToast"];

interface UseItemsManagementActionsOptions {
  confirm: Confirm;
  showToast: ShowToast;
}

export function useItemsManagementActions({ confirm, showToast }: UseItemsManagementActionsOptions) {
  const handleDuplicate = async (item: Item) => {
    await confirm({
      title: "Duplicar publicação",
      description: (
        <>
          Uma cópia de <strong className="text-ink">{item.name}</strong> será criada no inventário com um novo
          código e a mesma quantidade atual.
        </>
      ),
      confirmText: "Duplicar",
      variant: "primary",
      onConfirm: async () => {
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
        });
        showToast(`Publicação "${item.name}" duplicada!`, "success");
      },
    });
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
        showToast(`Publicação "${item.name}" removida do Estoque.`, "success");
      },
    });
  };

  return { handleDuplicate, requestDeleteItem };
}
