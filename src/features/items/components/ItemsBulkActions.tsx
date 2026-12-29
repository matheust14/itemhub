import React from "react";

import { Button } from "@/shared/components";

interface ItemsBulkActionsProps {
  selectedCount: number;
  selectedItemCount: number;
  isSelectionMode: boolean;
  hasPageItems: boolean;
  isBusy: boolean;
  isLoading: boolean;
  onToggleSelection: () => void;
  onSelectPage: () => void;
  onMovement: (type: "ENTRADA" | "SAIDA") => void;
}

export const ItemsBulkActions: React.FC<ItemsBulkActionsProps> = ({
  selectedCount,
  selectedItemCount,
  isSelectionMode,
  hasPageItems,
  isBusy,
  isLoading,
  onToggleSelection,
  onSelectPage,
  onMovement,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-line bg-surface px-4 py-3 shadow-ih-xs">
    <div className="text-xs text-ink-secondary">
      {selectedCount
        ? `${selectedCount} item(ns) selecionado(s)`
        : isSelectionMode
          ? "Toque nos itens para selecionar"
          : "Selecione itens para movimentação em lote"}
    </div>
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" onClick={onToggleSelection}>
        {isSelectionMode ? "Cancelar seleção" : "Selecionar"}
      </Button>
      {isSelectionMode && hasPageItems && (
        <Button variant="outline" size="sm" onClick={onSelectPage}>
          Selecionar página
        </Button>
      )}
      {selectedItemCount > 0 && (
        <>
          <Button
            variant="success"
            size="sm"
            disabled={isBusy}
            isLoading={isLoading}
            onClick={() => onMovement("ENTRADA")}
          >
            Entrada +1
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={isBusy}
            isLoading={isLoading}
            onClick={() => onMovement("SAIDA")}
          >
            Saída −1
          </Button>
        </>
      )}
    </div>
  </div>
);
