import { motion } from "framer-motion";
import { Copy, Eye, Pencil, Trash2 } from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";

import { Attribution, Badge } from "@/shared/components";
import type { Item } from "@/shared/types";

interface ItemCardProps {
  item: Item;
  categoryName: string;
  locationName: string;
  canEditItems: boolean;
  canDeleteItems: boolean;
  isMobile: boolean;
  isSelectionMode: boolean;
  isSelected: boolean;
  isQuickActionsExpanded: boolean;
  quickQuantity: number;
  quickActionDisabled: boolean;
  onToggleSelection: () => void;
  onTouchStart: React.TouchEventHandler<HTMLDivElement>;
  onTouchMove: React.TouchEventHandler<HTMLDivElement>;
  onTouchEnd: () => void;
  onTouchCancel: () => void;
  onClickCapture: React.MouseEventHandler<HTMLDivElement>;
  onToggleQuickActions: () => void;
  onQuickQuantityChange: (quantity: number) => void;
  onQuickMovement: (type: "ENTRADA" | "SAIDA") => void;
  onOpenEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

export const ItemCard: React.FC<ItemCardProps> = ({
  item,
  categoryName,
  locationName,
  canEditItems,
  canDeleteItems,
  isMobile,
  isSelectionMode,
  isSelected,
  isQuickActionsExpanded,
  quickQuantity,
  quickActionDisabled,
  onToggleSelection,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  onTouchCancel,
  onClickCapture,
  onToggleQuickActions,
  onQuickQuantityChange,
  onQuickMovement,
  onOpenEdit,
  onDuplicate,
  onDelete,
}) => (
  <motion.div
    layout
    key={item.id}
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.98 }}
    transition={{ duration: 0.18 }}
    onTouchStart={onTouchStart}
    onTouchMove={onTouchMove}
    onTouchEnd={onTouchEnd}
    onTouchCancel={onTouchCancel}
    onClickCapture={onClickCapture}
    className="group bg-surface border border-line hover:border-line-strong rounded-2xl p-5 shadow-ih-sm hover:shadow-ih-md motion-base relative overflow-hidden flex flex-col justify-between gap-4"
  >
    <div>
      {isSelectionMode && (
        <button
          type="button"
          aria-label={`${isSelected ? "Desmarcar" : "Selecionar"} ${item.name}`}
          aria-pressed={isSelected}
          onClick={(event) => {
            event.stopPropagation();
            onToggleSelection();
          }}
          className={`mb-3 min-h-11 rounded-xl border px-3 text-xs font-semibold motion-fast ${
            isSelected
              ? "border-primary bg-primary/10 text-primary-text"
              : "border-line bg-surface-muted text-ink-secondary"
          }`}
        >
          {isSelected ? "Selecionado" : "Selecionar item"}
        </button>
      )}

      {item.imageUrl && (
        <img
          src={item.imageUrl}
          alt={item.name}
          width={256}
          height={128}
          loading="lazy"
          decoding="async"
          className="mb-3.5 h-36 w-full rounded-xl object-cover border border-line"
        />
      )}

      <div className="flex justify-between items-start gap-3 mb-3.5">
        <div className="min-w-0">
          <Link
            to={`/items/${item.id}`}
            className="font-display font-semibold text-ink hover:text-primary-text motion-fast truncate block text-sm"
          >
            {item.name}
          </Link>
          <span className="text-xs text-ink-muted font-mono uppercase tracking-tight">{item.code}</span>
        </div>
        <Badge status={item.status} />
      </div>

      <div className="grid grid-cols-2 gap-2.5 mb-3.5">
        <div className="bg-surface-muted/60 rounded-xl p-3 border border-line">
          <span className="text-[11px] text-ink-muted block mb-0.5">Saldo físico</span>
          <div className="flex items-baseline gap-1">
            <span className="text-base font-bold text-ink tabular-nums">
              {item.quantity.toLocaleString("pt-BR")}
            </span>
            <span className="text-[11px] text-ink-muted">un</span>
          </div>
        </div>
        <div className="bg-surface-muted/60 rounded-xl p-3 border border-line">
          <span className="text-[11px] text-ink-muted block mb-0.5">Estante</span>
          <span className="text-xs font-medium text-ink truncate block mt-0.5">{locationName}</span>
        </div>
      </div>

      {canEditItems && (
        <>
          {isMobile && (
            <button
              type="button"
              aria-expanded={isQuickActionsExpanded}
              onClick={onToggleQuickActions}
              className="mb-2.5 min-h-11 w-full rounded-xl border border-line bg-surface-muted px-3 text-xs font-medium text-ink-secondary hover:text-ink motion-fast"
            >
              {isQuickActionsExpanded ? "Fechar ações de estoque" : "Movimentar estoque"}
            </button>
          )}
          {(!isMobile || isQuickActionsExpanded) && (
            <div
              className="mb-3.5 flex items-center gap-2"
              aria-label={`Ações rápidas de estoque para ${item.name}`}
            >
              <input
                type="number"
                min={1}
                inputMode="numeric"
                enterKeyHint="done"
                autoComplete="off"
                aria-label={`Quantidade da movimentação para ${item.name}`}
                className="h-11 w-16 rounded-xl border border-line bg-surface-muted px-2 text-center text-sm font-medium text-ink tabular-nums focus:outline-none focus:border-primary"
                value={quickQuantity}
                onChange={(event) =>
                  onQuickQuantityChange(Math.max(1, Number.parseInt(event.target.value, 10) || 1))
                }
              />
              <button
                type="button"
                disabled={quickActionDisabled}
                onClick={() => onQuickMovement("SAIDA")}
                className="min-h-11 flex-1 rounded-xl border border-danger/25 bg-danger/10 hover:bg-danger/15 px-2 text-xs font-semibold text-danger disabled:opacity-50 motion-fast tabular-nums"
                aria-label={`Registrar saída de ${quickQuantity} para ${item.name}`}
              >
                −{quickQuantity}
              </button>
              <button
                type="button"
                disabled={quickActionDisabled}
                onClick={() => onQuickMovement("ENTRADA")}
                className="min-h-11 flex-1 rounded-xl border border-success/25 bg-success/10 hover:bg-success/15 px-2 text-xs font-semibold text-success disabled:opacity-50 motion-fast tabular-nums"
                aria-label={`Registrar entrada de ${quickQuantity} para ${item.name}`}
              >
                +{quickQuantity}
              </button>
            </div>
          )}
        </>
      )}

      <Attribution
        createdByName={item.createdByName}
        createdAt={item.createdAt}
        updatedByName={item.updatedByName}
        updatedAt={item.updatedAt}
      />
    </div>

    <div className="flex items-center justify-between border-t border-line pt-3">
      <span className="text-xs text-ink-muted font-medium truncate">{categoryName}</span>
      <div className="flex gap-1.5 shrink-0">
        <Link
          to={`/items/${item.id}`}
          title="Ver detalhes"
          aria-label={`Ver detalhes de ${item.name}`}
          className="w-8 h-8 inline-flex items-center justify-center bg-surface-muted hover:bg-surface-subtle rounded-lg text-ink-secondary hover:text-ink border border-line motion-fast"
        >
          <Eye className="w-3.5 h-3.5" />
        </Link>
        {canEditItems && (
          <>
            <button
              type="button"
              onClick={onOpenEdit}
              title="Editar"
              aria-label={`Editar ${item.name}`}
              className="w-8 h-8 inline-flex items-center justify-center bg-surface-muted hover:bg-surface-subtle rounded-lg text-ink-secondary hover:text-ink border border-line motion-fast"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDuplicate}
              title="Duplicar"
              aria-label={`Duplicar ${item.name}`}
              className="w-8 h-8 inline-flex items-center justify-center bg-primary/10 hover:bg-primary/15 rounded-lg text-primary-text motion-fast"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        {canDeleteItems && (
          <button
            type="button"
            onClick={onDelete}
            title="Remover"
            aria-label={`Remover ${item.name}`}
            className="w-8 h-8 inline-flex items-center justify-center bg-danger/10 hover:bg-danger/15 rounded-lg text-danger motion-fast"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    </div>
  </motion.div>
);
