import { Copy, Eye, Pencil, Trash2 } from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";

import { Attribution, Badge } from "@/shared/components";
import type { Category, Item, Location } from "@/shared/types";

interface ItemsTableProps {
  items: Item[];
  categories: Category[];
  locations: Location[];
  canEditItems: boolean;
  canDeleteItems: boolean;
  onOpenEdit: (item: Item) => void;
  onDuplicate: (item: Item) => void;
  onDelete: (item: Item) => void;
}

export const ItemsTable: React.FC<ItemsTableProps> = ({
  items,
  categories,
  locations,
  canEditItems,
  canDeleteItems,
  onOpenEdit,
  onDuplicate,
  onDelete,
}) => (
  <div className="rounded-[18px] border border-line bg-surface shadow-ih-sm overflow-hidden">
    <div className="overflow-x-auto">
      <table className="w-full text-left border-collapse text-xs">
        <thead className="bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-b border-line">
          <tr>
            <th className="px-4 py-3">Símbolo</th>
            <th className="px-4 py-3">Título da publicação</th>
            <th className="px-4 py-3">Categoria</th>
            <th className="px-4 py-3">Estante</th>
            <th className="px-4 py-3 text-right">Quantidade</th>
            <th className="px-4 py-3">Situação</th>
            <th className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line text-ink-secondary">
          {items.map((item) => {
            const categoryName =
              categories.find((category) => category.id === item.categoryId)?.name ||
              item.category?.name ||
              "Geral";
            const locationName =
              locations.find((location) => location.id === item.locationId)?.name ||
              item.location?.name ||
              "Estante";

            return (
              <tr key={item.id} className="hover:bg-surface-muted/40 motion-fast">
                <td className="px-4 py-3.5 font-mono font-semibold text-primary-text whitespace-nowrap">
                  {item.code}
                </td>
                <td className="px-4 py-3.5">
                  <Link
                    to={`/items/${item.id}`}
                    className="font-semibold text-sm text-ink hover:text-primary-text motion-fast block mb-1"
                  >
                    {item.name}
                  </Link>
                  <Attribution
                    createdByName={item.createdByName}
                    createdAt={item.createdAt}
                    updatedByName={item.updatedByName}
                    updatedAt={item.updatedAt}
                  />
                </td>
                <td className="px-4 py-3.5">{categoryName}</td>
                <td className="px-4 py-3.5">{locationName}</td>
                <td className="px-4 py-3.5 text-right font-semibold text-ink tabular-nums">
                  {item.quantity.toLocaleString("pt-BR")}
                </td>
                <td className="px-4 py-3.5">
                  <Badge status={item.status} />
                </td>
                <td className="px-4 py-3.5 text-right">
                  <div className="flex justify-end gap-1.5">
                    <Link
                      to={`/items/${item.id}`}
                      title="Detalhes"
                      aria-label={`Detalhes de ${item.name}`}
                      className="w-8 h-8 inline-flex items-center justify-center bg-surface-muted hover:bg-surface-subtle rounded-lg text-ink-secondary hover:text-ink border border-line motion-fast"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Link>
                    {canEditItems && (
                      <>
                        <button
                          type="button"
                          onClick={() => onOpenEdit(item)}
                          title="Editar"
                          aria-label={`Editar ${item.name}`}
                          className="w-8 h-8 inline-flex items-center justify-center bg-surface-muted hover:bg-surface-subtle rounded-lg text-ink-secondary hover:text-ink border border-line motion-fast"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicate(item)}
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
                        onClick={() => onDelete(item)}
                        title="Excluir"
                        aria-label={`Excluir ${item.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center bg-danger/10 hover:bg-danger/15 rounded-lg text-danger motion-fast"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  </div>
);
