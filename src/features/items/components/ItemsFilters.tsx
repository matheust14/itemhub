import { LayoutGrid, List, Search, SlidersHorizontal, X } from "lucide-react";
import React from "react";

import { Button, Card, Input, Select } from "@/shared/components";
import type { Category, Location } from "@/shared/types";

export type ItemsSort = "NEWEST" | "NAME" | "QTY_DESC" | "QTY_ASC";
export type ItemsStatus = "" | "DISPONIVEL" | "ESTOQUE_BAIXO" | "INDISPONIVEL";

interface ItemsFiltersProps {
  taxonomyError?: string | null;
  onRetryTaxonomy: () => void;
  categories: Category[];
  locations: Location[];
  search: string;
  onSearchChange: (value: string) => void;
  onClearSearch: () => void;
  selectedCategory: string;
  onCategoryChange: (value: string) => void;
  selectedLocation: string;
  onLocationChange: (value: string) => void;
  selectedStatus: ItemsStatus;
  onStatusChange: (value: ItemsStatus) => void;
  visibleCount: number;
  sortBy: ItemsSort;
  onSortByChange: (value: ItemsSort) => void;
  viewMode: "GRID" | "TABLE";
  onViewModeChange: (value: "GRID" | "TABLE") => void;
  isMobile: boolean;
}

export const ItemsFilters: React.FC<ItemsFiltersProps> = ({
  taxonomyError,
  onRetryTaxonomy,
  categories,
  locations,
  search,
  onSearchChange,
  onClearSearch,
  selectedCategory,
  onCategoryChange,
  selectedLocation,
  onLocationChange,
  selectedStatus,
  onStatusChange,
  visibleCount,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
  isMobile,
}) => (
  <Card className="p-4 sm:p-5 space-y-4">
    {taxonomyError && (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 text-xs text-danger"
      >
        <span>{taxonomyError}</span>
        <Button size="sm" variant="secondary" onClick={onRetryTaxonomy}>
          Tentar carregar categorias e estantes novamente
        </Button>
      </div>
    )}

    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
      <div className="lg:col-span-2">
        <Input
          type="text"
          placeholder="Pesquisar pelo início do título..."
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          aria-label="Pesquisar publicações"
          icon={<Search className="w-4 h-4" />}
          rightElement={
            search ? (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Limpar busca"
                className="p-1 rounded-md text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : undefined
          }
          value={search}
          onChange={(event) => onSearchChange(event.target.value)}
        />
      </div>

      <Select
        aria-label="Filtrar por categoria"
        value={selectedCategory}
        onChange={(event) => onCategoryChange(event.target.value)}
      >
        <option value="">Todas as categorias</option>
        {categories.map((category) => (
          <option key={category.id} value={category.id}>
            {category.name}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filtrar por estante"
        value={selectedLocation}
        onChange={(event) => onLocationChange(event.target.value)}
      >
        <option value="">Todas as estantes</option>
        {locations.map((location) => (
          <option key={location.id} value={location.id}>
            {location.name}
          </option>
        ))}
      </Select>

      <Select
        aria-label="Filtrar por situação"
        value={selectedStatus}
        onChange={(event) => onStatusChange(event.target.value as ItemsStatus)}
      >
        <option value="">Todos os status</option>
        <option value="DISPONIVEL">Disponível</option>
        <option value="ESTOQUE_BAIXO">Estoque baixo</option>
        <option value="INDISPONIVEL">Indisponível</option>
      </Select>
    </div>

    <div className="flex flex-wrap justify-between items-center gap-3 pt-3 border-t border-line text-xs">
      <div className="flex items-center gap-2 text-ink-secondary">
        <SlidersHorizontal className="w-3.5 h-3.5 text-primary-text" />
        <span>
          Exibindo <strong className="text-ink tabular-nums">{visibleCount}</strong> publicações nesta página
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-ink-muted text-xs hidden sm:inline">Ordenar:</span>
          <Select
            aria-label="Ordenar publicações"
            className="min-h-[36px] py-1 text-xs w-auto"
            value={sortBy}
            onChange={(event) => onSortByChange(event.target.value as ItemsSort)}
          >
            <option value="NEWEST">Mais recentes</option>
            <option value="NAME">Nome (A-Z)</option>
            <option value="QTY_DESC">Maior quantidade</option>
            <option value="QTY_ASC">Menor quantidade</option>
          </Select>
        </div>

        {!isMobile && (
          <div className="flex bg-surface-muted border border-line rounded-xl p-1 gap-0.5">
            <button
              type="button"
              onClick={() => onViewModeChange("GRID")}
              className={`p-1.5 rounded-lg motion-fast ${
                viewMode === "GRID"
                  ? "bg-surface text-primary-text shadow-ih-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
              title="Visualização em grade"
              aria-label="Visualização em grade"
              aria-pressed={viewMode === "GRID"}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("TABLE")}
              className={`p-1.5 rounded-lg motion-fast ${
                viewMode === "TABLE"
                  ? "bg-surface text-primary-text shadow-ih-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
              title="Visualização em tabela"
              aria-label="Visualização em tabela"
              aria-pressed={viewMode === "TABLE"}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  </Card>
);
