import { AnimatePresence, motion } from "framer-motion";
import { Package, Plus } from "lucide-react";
import React from "react";

import { Button, Card, CardGridSkeleton, EmptyState, TableSkeleton } from "@/shared/components";
import type { Category, Item, Location } from "@/shared/types";

import { ItemCard } from "./ItemCard.js";
import { ItemsTable } from "./ItemsTable.js";

interface ItemsListingResultsProps {
  items: Item[];
  categories: Category[];
  locations: Location[];
  loading: boolean;
  loadError: string;
  viewMode: "GRID" | "TABLE";
  isMobile: boolean;
  canEditItems: boolean;
  canDeleteItems: boolean;
  isSelectionMode: boolean;
  selectedItemIds: string[];
  expandedQuickActionsItemId: string;
  quickQuantities: Record<string, number>;
  quickActionDisabled: boolean;
  onRetry: () => void;
  onCreate: () => void;
  onToggleSelection: (itemId: string) => void;
  onTouchStart: (event: React.TouchEvent<HTMLDivElement>, itemId: string) => void;
  onTouchMove: (event: React.TouchEvent<HTMLDivElement>, itemId: string) => void;
  onTouchEnd: (itemId: string) => void;
  onTouchCancel: () => void;
  onClickCapture: (event: React.MouseEvent<HTMLDivElement>, itemId: string) => void;
  onToggleQuickActions: (itemId: string) => void;
  onQuickQuantityChange: (itemId: string, quantity: number) => void;
  onQuickMovement: (item: Item, type: "ENTRADA" | "SAIDA") => void;
  onOpenEdit: (item: Item) => void;
  onDuplicate: (item: Item) => void;
  onDelete: (item: Item) => void;
}

export const ItemsListingResults: React.FC<ItemsListingResultsProps> = ({
  items,
  categories,
  locations,
  loading,
  loadError,
  viewMode,
  isMobile,
  canEditItems,
  canDeleteItems,
  isSelectionMode,
  selectedItemIds,
  expandedQuickActionsItemId,
  quickQuantities,
  quickActionDisabled,
  onRetry,
  onCreate,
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
}) => {
  if (loading) {
    return viewMode === "TABLE" && !isMobile ? (
      <TableSkeleton rows={6} columns={7} />
    ) : (
      <CardGridSkeleton count={6} />
    );
  }

  if (loadError) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm font-medium text-danger">{loadError}</p>
        <Button variant="outline" className="mt-4" onClick={onRetry}>
          Tentar novamente
        </Button>
      </Card>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        icon={<Package className="w-5 h-5" />}
        title="Nenhuma publicação encontrada"
        description="Ajuste os termos de pesquisa ou remova os filtros aplicados."
        action={
          canEditItems ? (
            <Button variant="primary" size="sm" onClick={onCreate}>
              <Plus className="w-4 h-4" /> Nova publicação
            </Button>
          ) : undefined
        }
      />
    );
  }

  if (viewMode !== "GRID" && !isMobile) {
    return (
      <ItemsTable
        items={items}
        categories={categories}
        locations={locations}
        canEditItems={canEditItems}
        canDeleteItems={canDeleteItems}
        onOpenEdit={onOpenEdit}
        onDuplicate={onDuplicate}
        onDelete={onDelete}
      />
    );
  }

  return (
    <motion.div layout className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
      <AnimatePresence mode="popLayout">
        {items.map((item) => (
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
            quickActionDisabled={quickActionDisabled}
            onToggleSelection={() => onToggleSelection(item.id)}
            onTouchStart={(event) => onTouchStart(event, item.id)}
            onTouchMove={(event) => onTouchMove(event, item.id)}
            onTouchEnd={() => onTouchEnd(item.id)}
            onTouchCancel={onTouchCancel}
            onClickCapture={(event) => onClickCapture(event, item.id)}
            onToggleQuickActions={() => onToggleQuickActions(item.id)}
            onQuickQuantityChange={(quantity) => onQuickQuantityChange(item.id, quantity)}
            onQuickMovement={(type) => onQuickMovement(item, type)}
            onOpenEdit={() => onOpenEdit(item)}
            onDuplicate={() => onDuplicate(item)}
            onDelete={() => onDelete(item)}
          />
        ))}
      </AnimatePresence>
    </motion.div>
  );
};
