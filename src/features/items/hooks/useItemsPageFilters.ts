import { useEffect, useState } from "react";

import type { ItemsSort, ItemsStatus, ItemsViewSettings } from "../utils/itemsPageSettings.js";
import { readItemsViewSettings } from "../utils/itemsPageSettings.js";

interface UseItemsPageFiltersOptions {
  userId?: string;
  searchParams: URLSearchParams;
}

export function useItemsPageFilters({ userId, searchParams }: UseItemsPageFiltersOptions) {
  const [savedView] = useState(() => readItemsViewSettings(userId));
  const [search, setSearch] = useState(() => searchParams.get("q") || savedView.search);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState(savedView.category);
  const [selectedLocation, setSelectedLocation] = useState(savedView.location);
  const [selectedStatus, setSelectedStatus] = useState<ItemsStatus>(() => {
    const status = searchParams.get("status") || savedView.status;
    return ["DISPONIVEL", "ESTOQUE_BAIXO", "INDISPONIVEL"].includes(status) ? (status as ItemsStatus) : "";
  });
  const [sortBy, setSortBy] = useState<ItemsSort>(savedView.sortBy);
  const [viewMode, setViewMode] = useState<"GRID" | "TABLE">(savedView.viewMode);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const status = searchParams.get("status") || "";
    if (["DISPONIVEL", "ESTOQUE_BAIXO", "INDISPONIVEL"].includes(status)) {
      setSelectedStatus(status as ItemsStatus);
    }
  }, [searchParams]);

  useEffect(() => {
    const query = searchParams.get("q");
    if (query === null) return;
    setSearch(query);
    setDebouncedSearch(query);
  }, [searchParams]);

  useEffect(() => {
    const category = searchParams.get("category") || "";
    const location = searchParams.get("location") || "";
    if (!category && !location) return;
    setSelectedCategory(category);
    setSelectedLocation(location);
  }, [searchParams]);

  useEffect(() => {
    if (!userId) return;
    try {
      localStorage.setItem(
        `itemhub-items-view:${userId}`,
        JSON.stringify({
          search,
          category: selectedCategory,
          location: selectedLocation,
          status: selectedStatus,
          sortBy,
          viewMode,
        } satisfies ItemsViewSettings)
      );
    } catch (error) {
      console.warn("Não foi possível salvar as preferências de publicações:", error);
    }
  }, [userId, search, selectedCategory, selectedLocation, selectedStatus, sortBy, viewMode]);

  return {
    search,
    setSearch,
    debouncedSearch,
    selectedCategory,
    setSelectedCategory,
    selectedLocation,
    setSelectedLocation,
    selectedStatus,
    setSelectedStatus,
    sortBy,
    setSortBy,
    viewMode,
    setViewMode,
  };
}
