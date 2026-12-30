import { LayoutGrid, List, SlidersHorizontal, X } from "lucide-react";
import React from "react";

import { Button, Select } from "@/shared/components";
import { RefSearchIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { Category, Location } from "@/shared/types";

import type { ItemsSort, ItemsStatus } from "../utils/itemsPageSettings.js";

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
  <section
    className="ih-panel ih-panel--accent"
    style={{ "--ih-panel-accent": SECTION_TONES.items.accent } as React.CSSProperties}
    aria-label="Filtros de publicações"
  >
    {taxonomyError && (
      <div
        role="alert"
        className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 text-xs text-danger"
      >
        <span>{taxonomyError}</span>
        <Button size="sm" variant="secondary" onClick={onRetryTaxonomy}>
          Tentar carregar categorias e estantes novamente
        </Button>
      </div>
    )}

    <label className="ih-search w-full">
      <RefSearchIcon size={17} aria-hidden="true" />
      <input
        type="text"
        placeholder="Pesquisar título..."
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label="Pesquisar publicações"
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      {search && (
        <button
          type="button"
          onClick={onClearSearch}
          aria-label="Limpar busca"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink motion-fast"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </label>

    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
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
        <option value="ESTOQUE_BAIXO">Abaixo do mínimo</option>
        <option value="INDISPONIVEL">Indisponível</option>
      </Select>
    </div>

    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-xs">
      <div className="flex items-center gap-2 text-ink-secondary">
        <SlidersHorizontal className="h-3.5 w-3.5 text-primary-text" aria-hidden="true" />
        <span>
          Exibindo <strong className="tabular-nums text-ink">{visibleCount}</strong> publicações nesta página
        </span>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="hidden text-xs text-ink-muted sm:inline">Ordenar:</span>
          <Select
            aria-label="Ordenar publicações"
            className="w-auto !h-9 py-1 text-xs"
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
          <div className="flex gap-0.5 rounded-[22px] border border-line bg-surface-muted p-1">
            <button
              type="button"
              onClick={() => onViewModeChange("GRID")}
              className={`rounded-[18px] p-1.5 motion-fast ${
                viewMode === "GRID"
                  ? "bg-surface text-primary-text shadow-ih-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
              title="Visualização em grade"
              aria-label="Visualização em grade"
              aria-pressed={viewMode === "GRID"}
            >
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("TABLE")}
              className={`rounded-[18px] p-1.5 motion-fast ${
                viewMode === "TABLE"
                  ? "bg-surface text-primary-text shadow-ih-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
              title="Visualização em tabela"
              aria-label="Visualização em tabela"
              aria-pressed={viewMode === "TABLE"}
            >
              <List className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  </section>
);
