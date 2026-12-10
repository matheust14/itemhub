import { type Dispatch, type SetStateAction, useCallback, useMemo, useState } from "react";

import { coreStore } from "@/services/api.js";
import type { ConfirmOptions, ToastItem } from "@/shared/components";
import type { Item } from "@/shared/types";

interface UseItemsMovementActionsOptions {
  items: Item[];
  selectedItemIds: string[];
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  showToast: (message: string, type?: ToastItem["type"]) => void;
  setItems: Dispatch<SetStateAction<Item[]>>;
  setSelectedItemIds: Dispatch<SetStateAction<string[]>>;
  setIsSelectionMode: Dispatch<SetStateAction<boolean>>;
  reload: () => void;
}

export function useItemsMovementActions({
  items,
  selectedItemIds,
  confirm,
  showToast,
  setItems,
  setSelectedItemIds,
  setIsSelectionMode,
  reload,
}: UseItemsMovementActionsOptions) {
  const [quickActionItemId, setQuickActionItemId] = useState("");
  const [quickQuantities, setQuickQuantities] = useState<Record<string, number>>({});
  const selectedItems = useMemo(
    () => items.filter((item) => selectedItemIds.includes(item.id)),
    [items, selectedItemIds]
  );

  const handleQuickMovement = useCallback(
    async (item: Item, type: "ENTRADA" | "SAIDA") => {
      const quantity = Math.max(1, Math.floor(quickQuantities[item.id] || 1));
      if (type === "SAIDA") {
        if (quantity > item.quantity) {
          showToast("A saída não pode ser maior que a quantidade disponível.", "error");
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
        reload();
        showToast(
          error instanceof Error ? error.message : "Não foi possível registrar a movimentação.",
          "error"
        );
      } finally {
        setQuickActionItemId("");
      }
    },
    [confirm, quickQuantities, reload, setItems, showToast]
  );

  const handleBulkMovement = useCallback(
    async (type: "ENTRADA" | "SAIDA") => {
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
    },
    [confirm, selectedItems, setIsSelectionMode, setSelectedItemIds, showToast]
  );

  return {
    quickActionItemId,
    quickQuantities,
    setQuickQuantities,
    selectedItems,
    handleQuickMovement,
    handleBulkMovement,
  };
}
