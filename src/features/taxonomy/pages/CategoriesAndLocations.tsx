import type { LucideIcon } from "lucide-react";
import { Layers, Search } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import { useTaxonomy } from "@/contexts/TaxonomyContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import { listItems } from "@/features/items";
import { Button, PageHeader, Select, useConfirm, useToast } from "@/shared/components";
import { RefLayersIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { Category, Item, Location } from "@/shared/types";

import { TaxonomyAnalytics } from "../components/TaxonomyAnalytics.js";
import type { TaxonomyRecordStats } from "../components/TaxonomyCard.js";
import { TAXONOMY_KIND_ORDER, TAXONOMY_KINDS, type TaxonomyKindId } from "../components/taxonomyConfig.js";
import { TaxonomySection, type TaxonomySectionActions } from "../components/TaxonomySection.js";
import { useTaxonomyActions } from "../hooks/useTaxonomyActions.js";

type TabId = "all" | TaxonomyKindId;
type SortId = "name" | "titles" | "exemplares" | "recent";

const SORT_OPTIONS: Array<{ id: SortId; label: string }> = [
  { id: "name", label: "Nome (A–Z)" },
  { id: "titles", label: "Mais títulos" },
  { id: "exemplares", label: "Mais exemplares" },
  { id: "recent", label: "Mais recentes" },
];

function normalizeText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

interface KindStats {
  titles: number;
  exemplares: number;
  related: Map<string, number>;
}

function buildRelated(stats: KindStats): TaxonomyRecordStats {
  const related = [...stats.related.entries()]
    .sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0]))
    .slice(0, 3)
    .map(([name]) => name);
  return {
    titles: stats.titles,
    exemplares: stats.exemplares,
    related,
    relatedTotal: stats.related.size,
  };
}

function TaxonomySegmentedControl({
  tab,
  counts,
  onChange,
}: {
  tab: TabId;
  counts: Record<TabId, number>;
  onChange: (tab: TabId) => void;
}) {
  const tabs: Array<{ id: TabId; label: string; icon: LucideIcon }> = [
    { id: "all", label: "Todos", icon: Layers },
    { id: "category", label: TAXONOMY_KINDS.category.label, icon: TAXONOMY_KINDS.category.icon },
    { id: "location", label: TAXONOMY_KINDS.location.label, icon: TAXONOMY_KINDS.location.icon },
  ];

  return (
    <div
      role="tablist"
      aria-label="Tipo de organização"
      className="flex w-full flex-wrap items-center gap-1 rounded-2xl border border-line bg-surface p-1.5 shadow-ih-sm sm:sticky sm:top-3 sm:z-20 sm:w-auto"
    >
      {tabs.map(({ id, label, icon: TabIcon }) => {
        const active = tab === id;
        const kindConfig = id === "all" ? null : TAXONOMY_KINDS[id];
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(id)}
            className={`inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-[13px] font-semibold transition-colors duration-150 motion-fast sm:flex-none sm:gap-2 sm:px-4 sm:text-sm ${
              active
                ? kindConfig
                  ? `${kindConfig.accentBg} ${kindConfig.accentText} border ${kindConfig.accentBorder}`
                  : "border border-primary/40 bg-primary-soft text-primary-text"
                : "border border-transparent text-ink-secondary hover:bg-surface-muted hover:text-ink"
            }`}
          >
            <TabIcon className="h-4 w-4" aria-hidden="true" />
            <span className="max-w-24 truncate sm:max-w-none">{label}</span>
            <span
              className={`hidden rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums sm:inline-block ${
                active ? "bg-surface/60" : "bg-surface-muted text-ink-muted"
              }`}
            >
              {counts[id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// 1. Organização Unificada: Categorias & Estantes
export const CategoriesAndLocations: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { categories, locations, loading, error, retry } = useTaxonomy();
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const canManageTaxonomy = usePermission("manageTaxonomy");
  const {
    newCat,
    setNewCat,
    newLoc,
    setNewLoc,
    savingAction,
    editingCat,
    setEditingCat,
    editingLoc,
    setEditingLoc,
    handleAddCat,
    handleAddLoc,
    handleEditCat,
    handleEditLoc,
    cancelEditCat,
    cancelEditLoc,
    requestDeleteTaxonomy,
  } = useTaxonomyActions({ categories, locations, confirm, showToast });

  const tabParam = searchParams.get("tab");
  const tab: TabId = tabParam === "category" || tabParam === "location" ? tabParam : "all";
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortId>("name");
  const [addingKind, setAddingKind] = useState<TaxonomyKindId | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [itemsLoading, setItemsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setItemsLoading(true);
    void listItems()
      .then((loaded) => {
        if (active) setItems(loaded);
      })
      .catch((loadError: unknown) => {
        console.warn("Não foi possível carregar os itens para a organização:", loadError);
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setItemsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categories.length, locations.length]);

  const stats = useMemo(() => {
    const catStats = new Map<string, KindStats>();
    const locStats = new Map<string, KindStats>();
    for (const category of categories) {
      catStats.set(category.id, { titles: 0, exemplares: 0, related: new Map() });
    }
    for (const location of locations) {
      locStats.set(location.id, { titles: 0, exemplares: 0, related: new Map() });
    }
    const categoryNameById = new Map(categories.map((category) => [category.id, category.name]));
    const locationNameById = new Map(locations.map((location) => [location.id, location.name]));

    for (const item of items ?? []) {
      const cat = catStats.get(item.categoryId);
      if (cat) {
        cat.titles += 1;
        cat.exemplares += item.quantity || 0;
        const relatedName = locationNameById.get(item.locationId);
        if (relatedName) cat.related.set(relatedName, (cat.related.get(relatedName) || 0) + 1);
      }
      const loc = locStats.get(item.locationId);
      if (loc) {
        loc.titles += 1;
        loc.exemplares += item.quantity || 0;
        const relatedName = categoryNameById.get(item.categoryId);
        if (relatedName) loc.related.set(relatedName, (loc.related.get(relatedName) || 0) + 1);
      }
    }

    const catResult = new Map<string, TaxonomyRecordStats>();
    const locResult = new Map<string, TaxonomyRecordStats>();
    for (const [id, value] of catStats) catResult.set(id, buildRelated(value));
    for (const [id, value] of locStats) locResult.set(id, buildRelated(value));
    return { category: catResult, location: locResult };
  }, [items, categories, locations]);

  const normalizedSearch = normalizeText(search.trim());
  const filterAndSort = useMemo(() => {
    const process = <T extends Category | Location>(
      records: T[],
      kindStats: Map<string, TaxonomyRecordStats>
    ) => {
      const filtered = normalizedSearch
        ? records.filter((record) => normalizeText(record.name).includes(normalizedSearch))
        : records;
      const sorted = [...filtered].sort((first, second) => {
        if (sortBy === "titles") {
          return (kindStats.get(second.id)?.titles ?? 0) - (kindStats.get(first.id)?.titles ?? 0);
        }
        if (sortBy === "exemplares") {
          return (kindStats.get(second.id)?.exemplares ?? 0) - (kindStats.get(first.id)?.exemplares ?? 0);
        }
        if (sortBy === "recent") {
          return (second.createdAt ?? "").localeCompare(first.createdAt ?? "");
        }
        return first.name.localeCompare(second.name, "pt-BR");
      });
      return sorted;
    };
    return {
      category: process(categories, stats.category),
      location: process(locations, stats.location),
    };
  }, [categories, locations, normalizedSearch, sortBy, stats]);

  const handleViewItems = (kind: TaxonomyKindId, id: string) => {
    navigate(`/items?${TAXONOMY_KINDS[kind].itemsParam}=${encodeURIComponent(id)}`);
  };

  const handleTabChange = (next: TabId) => {
    setSearchParams(next === "all" ? {} : { tab: next }, { replace: true });
  };

  const anySaving = savingAction !== null;
  const statsLoading = loading || itemsLoading;

  const sectionActions: Record<TaxonomyKindId, TaxonomySectionActions> = {
    category: {
      isAdding: addingKind === "category",
      newValue: newCat,
      onNewValueChange: setNewCat,
      onStartAdd: () => setAddingKind("category"),
      onCancelAdd: () => setAddingKind(null),
      onSubmitAdd: handleAddCat,
      saving: anySaving,
      editing: editingCat,
      onEditingNameChange: (value) => editingCat && setEditingCat({ ...editingCat, name: value }),
      onStartEdit: (record) => setEditingCat({ id: record.id, name: record.name }),
      onSaveEdit: (id, name) => void handleEditCat(id, name),
      onCancelEdit: cancelEditCat,
      onDelete: (id, name) => void requestDeleteTaxonomy("CAT", id, name),
    },
    location: {
      isAdding: addingKind === "location",
      newValue: newLoc,
      onNewValueChange: setNewLoc,
      onStartAdd: () => setAddingKind("location"),
      onCancelAdd: () => setAddingKind(null),
      onSubmitAdd: handleAddLoc,
      saving: anySaving,
      editing: editingLoc,
      onEditingNameChange: (value) => editingLoc && setEditingLoc({ ...editingLoc, name: value }),
      onStartEdit: (record) => setEditingLoc({ id: record.id, name: record.name }),
      onSaveEdit: (id, name) => void handleEditLoc(id, name),
      onCancelEdit: cancelEditLoc,
      onDelete: (id, name) => void requestDeleteTaxonomy("LOC", id, name),
    },
  };

  const counts: Record<TabId, number> = {
    all: categories.length + locations.length,
    category: categories.length,
    location: locations.length,
  };

  const renderSection = (kind: TaxonomyKindId): ReactNode => (
    <TaxonomySection
      kind={kind}
      records={filterAndSort[kind]}
      totalCount={kind === "category" ? categories.length : locations.length}
      searchTerm={search.trim()}
      stats={stats[kind]}
      statsLoading={statsLoading}
      canManage={canManageTaxonomy}
      actions={sectionActions[kind]}
      onViewItems={handleViewItems}
    />
  );

  const accent = SECTION_TONES.organization.accent;

  return (
    <div className="ih-page pb-6">
      <PageHeader
        icon={RefLayersIcon}
        accent={accent}
        title="Organização"
        description={`${categories.length} ${categories.length === 1 ? "categoria" : "categorias"} e ${locations.length} ${locations.length === 1 ? "estante" : "estantes"} organizando as publicações.`}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="ih-search min-w-0 flex-1">
          <Search size={17} strokeWidth={1.7} aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nome..."
            aria-label="Buscar categoria ou estante"
          />
        </div>
        <Select
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value as SortId)}
          aria-label="Ordenar por"
          className="w-full sm:w-44"
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/5 p-4 text-xs text-danger"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={retry}>
            Tentar novamente
          </Button>
        </div>
      )}

      <TaxonomyAnalytics
        categories={categories}
        locations={locations}
        items={items ?? []}
        itemsLoading={itemsLoading}
        taxonomyLoading={loading}
      />

      <TaxonomySegmentedControl tab={tab} counts={counts} onChange={handleTabChange} />

      {tab === "all" ? (
        <div className="space-y-8">
          {TAXONOMY_KIND_ORDER.map((kind) => (
            <div key={kind} className="space-y-3">
              {renderSection(kind)}
            </div>
          ))}
        </div>
      ) : (
        renderSection(tab)
      )}

      {dialog}
    </div>
  );
};
