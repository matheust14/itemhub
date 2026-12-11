import { History, type LucideIcon, Package, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { can } from "@/core/security";
import { subscribeItemsPage } from "@/features/items";
import type { IconBadgeTone } from "@/shared/components";
import type { Item } from "@/shared/types";

import type { DashboardNavItem } from "./DashboardSidebar.js";
import { dashboardAdminNavItems, dashboardNavItems } from "./layoutNavigation.js";

const RECENT_SEARCHES_KEY = "itemhub-recent-searches";
const MAX_RECENT_SEARCHES = 5;
const MIN_QUERY_LENGTH = 2;
const DEBOUNCE_MS = 200;
const ITEM_RESULTS_LIMIT = 6;

export type GlobalSearchEntryKind = "recent" | "page" | "item" | "view-all";

export interface GlobalSearchEntry {
  id: string;
  kind: GlobalSearchEntryKind;
  title: string;
  subtitle?: string;
  /** Texto auxiliar à direita do título (ex.: quantidade com unidade). */
  meta?: string;
  icon: LucideIcon;
  tone: IconBadgeTone;
  item?: Item;
  path?: string;
  term?: string;
}

export interface GlobalSearchGroup {
  id: "quick" | "recent" | "items" | "pages" | "action";
  label: string;
  entries: GlobalSearchEntry[];
  state?: "loading" | "error" | "empty";
}

function normalizeText(value: string): string {
  return value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

function readRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function writeRecentSearches(terms: string[]) {
  try {
    window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(terms));
  } catch {
    // armazenamento indisponível — recentes ficam apenas em memória
  }
}

function itemSubtitle(item: Item): string {
  const parts = [item.code, item.category?.name ?? "Geral", item.location?.name ?? "Estante"].filter(Boolean);
  return parts.join(" · ");
}

export function useGlobalSearch({
  isOpen,
  role,
  onClose,
}: {
  isOpen: boolean;
  role: string;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [itemResults, setItemResults] = useState<Item[]>([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const requestSeq = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    setQuery("");
    setDebouncedQuery("");
    setActiveIndex(0);
    setItemResults([]);
    setItemsError("");
    setRecentSearches(readRecentSearches());
  }, [isOpen]);

  useEffect(() => {
    const term = query.trim();
    const handle = window.setTimeout(() => setDebouncedQuery(term), DEBOUNCE_MS);
    return () => window.clearTimeout(handle);
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [debouncedQuery]);

  const searching = debouncedQuery.length >= MIN_QUERY_LENGTH;

  useEffect(() => {
    if (!isOpen || !searching) {
      setItemResults([]);
      setItemsLoading(false);
      setItemsError("");
      return;
    }
    const seq = ++requestSeq.current;
    setItemsLoading(true);
    setItemsError("");
    const unsubscribe = subscribeItemsPage(
      { namePrefix: debouncedQuery },
      ITEM_RESULTS_LIMIT,
      null,
      (page) => {
        if (seq !== requestSeq.current) return;
        setItemResults(page.items);
        setItemsLoading(false);
      },
      (error) => {
        if (seq !== requestSeq.current) return;
        console.error("Falha ao buscar publicações:", error);
        setItemsError("Não foi possível buscar publicações. Verifique a conexão e tente novamente.");
        setItemsLoading(false);
      }
    );
    return unsubscribe;
  }, [isOpen, searching, debouncedQuery]);

  const addRecentSearch = useCallback((term: string) => {
    const clean = term.trim();
    if (!clean) return;
    setRecentSearches((current) => {
      const next = [clean, ...current.filter((entry) => normalizeText(entry) !== normalizeText(clean))].slice(
        0,
        MAX_RECENT_SEARCHES
      );
      writeRecentSearches(next);
      return next;
    });
  }, []);

  const removeRecentSearch = useCallback((term: string) => {
    setRecentSearches((current) => {
      const next = current.filter((entry) => entry !== term);
      writeRecentSearches(next);
      return next;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    writeRecentSearches([]);
  }, []);

  const pageEntries = useMemo<GlobalSearchEntry[]>(() => {
    const toEntry = (item: DashboardNavItem, tone: IconBadgeTone, subtitle?: string): GlobalSearchEntry => ({
      id: `page:${item.path}`,
      kind: "page",
      title: item.label,
      subtitle: subtitle ?? item.section,
      icon: item.icon,
      tone,
      path: item.path,
    });
    return [
      ...dashboardNavItems.map((item) => toEntry(item, "primary")),
      ...dashboardAdminNavItems
        .filter((item) => can(role, item.permission))
        .map((item) => toEntry(item, "accent", "Administração")),
    ];
  }, [role]);

  const groups = useMemo<GlobalSearchGroup[]>(() => {
    const term = debouncedQuery;
    if (!term) {
      const result: GlobalSearchGroup[] = [];
      if (pageEntries.length > 0) {
        result.push({ id: "quick", label: "Acesso rápido", entries: pageEntries });
      }
      if (recentSearches.length > 0) {
        result.push({
          id: "recent",
          label: "Buscas recentes",
          entries: recentSearches.map((entry) => ({
            id: `recent:${entry}`,
            kind: "recent" as const,
            title: entry,
            icon: History,
            tone: "neutral" as const,
            term: entry,
          })),
        });
      }
      return result;
    }

    const normalizedTerm = normalizeText(term);
    const result: GlobalSearchGroup[] = [];

    if (searching) {
      const itemEntries: GlobalSearchEntry[] = itemResults.map((item) => ({
        id: `item:${item.id}`,
        kind: "item",
        title: item.name,
        subtitle: itemSubtitle(item),
        meta: `${item.quantity.toLocaleString("pt-BR")} ${item.unit}`,
        icon: Package,
        tone: "primary",
        item,
      }));
      result.push({
        id: "items",
        label: "Publicações",
        entries: itemEntries,
        state: itemsLoading
          ? "loading"
          : itemsError
            ? "error"
            : itemEntries.length === 0
              ? "empty"
              : undefined,
      });
    }

    const pageMatches = pageEntries.filter((entry) =>
      normalizeText(`${entry.title} ${entry.subtitle ?? ""}`).includes(normalizedTerm)
    );
    if (pageMatches.length > 0) {
      result.push({ id: "pages", label: "Páginas", entries: pageMatches });
    }

    result.push({
      id: "action",
      label: "Busca",
      entries: [
        {
          id: "view-all",
          kind: "view-all",
          title: `Ver todos os resultados para “${term}”`,
          subtitle: "Abrir Publicações com esse filtro",
          icon: Search,
          tone: "accent",
        },
      ],
    });

    return result;
  }, [debouncedQuery, searching, itemResults, itemsLoading, itemsError, pageEntries, recentSearches]);

  const flatEntries = useMemo(() => groups.flatMap((group) => group.entries), [groups]);

  const activateEntry = useCallback(
    (entry: GlobalSearchEntry | undefined) => {
      if (!entry) return;
      if (entry.kind === "recent") {
        setQuery(entry.term ?? "");
        return;
      }
      if (entry.kind === "view-all") {
        const term = query.trim() || debouncedQuery;
        if (!term) return;
        addRecentSearch(term);
        navigate(`/items?q=${encodeURIComponent(term)}`);
        onClose();
        return;
      }
      const path = entry.kind === "item" && entry.item ? `/items/${entry.item.id}` : entry.path;
      if (!path) return;
      navigate(path);
      onClose();
    },
    [query, debouncedQuery, addRecentSearch, navigate, onClose]
  );

  return {
    query,
    setQuery,
    debouncedQuery,
    groups,
    flatEntries,
    activeIndex,
    setActiveIndex,
    activateEntry,
    recentSearches,
    removeRecentSearch,
    clearRecentSearches,
  };
}
