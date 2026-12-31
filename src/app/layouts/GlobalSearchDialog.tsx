import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search, SearchX, X } from "lucide-react";
import React, { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";

import { useIsDesktop } from "@/hooks/useMediaQuery.js";
import { Badge, IconBadge, Skeleton } from "@/shared/components";

import type { GlobalSearchEntry, GlobalSearchGroup } from "./useGlobalSearch.js";
import { useGlobalSearch } from "./useGlobalSearch.js";

const LISTBOX_ID = "global-search-listbox";

function normalizeForMatch(value: string): string {
  return value.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[̀-ͯ]/g, "");
}

interface HighlightPart {
  text: string;
  match: boolean;
}

function highlightParts(text: string, query: string): HighlightPart[] {
  const normalizedQuery = normalizeForMatch(query);
  if (!normalizedQuery) return [{ text, match: false }];

  const normChars: string[] = [];
  const indexMap: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    const normalizedChar = normalizeForMatch(text[index]);
    for (const char of normalizedChar) {
      normChars.push(char);
      indexMap.push(index);
    }
  }
  const haystack = normChars.join("");
  const start = haystack.indexOf(normalizedQuery);
  if (start === -1) return [{ text, match: false }];

  const end = start + normalizedQuery.length - 1;
  const origStart = indexMap[start];
  const origEnd = indexMap[end] + 1;
  return [
    { text: text.slice(0, origStart), match: false },
    { text: text.slice(origStart, origEnd), match: true },
    { text: text.slice(origEnd), match: false },
  ].filter((part) => part.text.length > 0);
}

function HighlightedText({ text, query }: { text: string; query: string }) {
  const parts = useMemo(() => highlightParts(text, query), [text, query]);
  return (
    <>
      {parts.map((part, index) =>
        part.match ? (
          <mark key={index} className="rounded bg-primary/15 px-0.5 text-ink">
            {part.text}
          </mark>
        ) : (
          <React.Fragment key={index}>{part.text}</React.Fragment>
        )
      )}
    </>
  );
}

interface SearchOptionProps {
  entry: GlobalSearchEntry;
  index: number;
  active: boolean;
  query: string;
  onActivate: (entry: GlobalSearchEntry) => void;
  onHover: (index: number) => void;
  onRemoveRecent?: (term: string) => void;
}

const SearchOption: React.FC<SearchOptionProps> = ({
  entry,
  index,
  active,
  query,
  onActivate,
  onHover,
  onRemoveRecent,
}) => {
  const optionId = `global-search-option-${entry.id}`;
  return (
    <div
      id={optionId}
      role="option"
      aria-selected={active}
      onClick={() => onActivate(entry)}
      onMouseEnter={() => onHover(index)}
      className={`group relative flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl px-3 py-2 motion-fast ${
        active ? "bg-surface-muted" : "hover:bg-surface-muted/60"
      }`}
    >
      {active && <span className="absolute left-0 h-6 w-0.5 rounded-full bg-primary" aria-hidden="true" />}
      <IconBadge icon={entry.icon} tone={entry.tone} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-ink">
          <HighlightedText text={entry.title} query={query} />
        </p>
        {entry.subtitle && (
          <p className="truncate text-xs text-ink-muted">
            <HighlightedText text={entry.subtitle} query={query} />
          </p>
        )}
      </div>
      {entry.meta && <span className="shrink-0 text-xs text-ink-muted tabular-nums">{entry.meta}</span>}
      {entry.item && <Badge status={entry.item.status} />}
      {entry.kind === "recent" && onRemoveRecent && entry.term && (
        <button
          type="button"
          aria-label={`Remover busca recente ${entry.term}`}
          title="Remover"
          onClick={(event) => {
            event.stopPropagation();
            onRemoveRecent(entry.term ?? "");
          }}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted opacity-0 transition-opacity hover:bg-surface hover:text-ink focus-visible:opacity-100 group-hover:opacity-100 motion-fast"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line bg-surface-muted px-1.5 font-sans text-[10px] font-semibold text-ink-muted">
    {children}
  </kbd>
);

interface GlobalSearchDialogProps {
  isOpen: boolean;
  role: string;
  onClose: () => void;
}

export const GlobalSearchDialog: React.FC<GlobalSearchDialogProps> = ({ isOpen, role, onClose }) => {
  const prefersReducedMotion = useReducedMotion();
  const isDesktop = useIsDesktop();
  const inputRef = useRef<HTMLInputElement>(null);
  const restoreFocusRef = useRef<Element | null>(null);
  const {
    query,
    setQuery,
    groups,
    flatEntries,
    activeIndex,
    setActiveIndex,
    activateEntry,
    removeRecentSearch,
    clearRecentSearches,
  } = useGlobalSearch({ isOpen, role, onClose });

  const safeActiveIndex = flatEntries.length > 0 ? Math.min(activeIndex, flatEntries.length - 1) : -1;
  const activeEntry = safeActiveIndex >= 0 ? flatEntries[safeActiveIndex] : undefined;
  const activeOptionId = activeEntry ? `global-search-option-${activeEntry.id}` : undefined;

  useEffect(() => {
    if (!isOpen) return;
    restoreFocusRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      const restoreTarget = restoreFocusRef.current;
      if (restoreTarget instanceof HTMLElement) restoreTarget.focus();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !activeOptionId) return;
    document.getElementById(activeOptionId)?.scrollIntoView({ block: "nearest" });
  }, [isOpen, activeOptionId, safeActiveIndex]);

  const moveActive = (delta: number) => {
    if (flatEntries.length === 0) return;
    setActiveIndex((current) => (current + delta + flatEntries.length) % flatEntries.length);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(0, flatEntries.length - 1));
    } else if (event.key === "Enter") {
      event.preventDefault();
      activateEntry(activeEntry);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    } else if (event.key === "Tab") {
      const panel = event.currentTarget;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>("input, button:not([disabled]), [tabindex]:not([tabindex='-1'])")
      ).filter((element) => element.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;
      if (event.shiftKey && (current === first || !panel.contains(current))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (current === last || !panel.contains(current))) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  const announcement =
    groups.find((group) => group.id === "items")?.state === "loading"
      ? "Buscando publicações…"
      : `${flatEntries.length} ${flatEntries.length === 1 ? "resultado disponível" : "resultados disponíveis"}`;

  const renderGroup = (group: GlobalSearchGroup) => (
    <div key={group.id} role="group" aria-label={group.label}>
      <div className="flex items-center justify-between px-3 pb-1 pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{group.label}</p>
        {group.id === "recent" && (
          <button
            type="button"
            onClick={clearRecentSearches}
            className="text-[11px] font-medium text-ink-muted hover:text-ink motion-fast"
          >
            Limpar
          </button>
        )}
      </div>
      <div role="presentation">
        {group.entries.map((entry) => {
          const index = flatEntries.indexOf(entry);
          return (
            <SearchOption
              key={entry.id}
              entry={entry}
              index={index}
              active={index === safeActiveIndex}
              query={query}
              onActivate={activateEntry}
              onHover={setActiveIndex}
              onRemoveRecent={group.id === "recent" ? removeRecentSearch : undefined}
            />
          );
        })}
        {group.state === "loading" && (
          <div className="space-y-2 px-3 py-2" aria-hidden="true">
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
            <Skeleton className="h-11 w-full rounded-xl" />
          </div>
        )}
        {group.state === "error" && (
          <p role="alert" className="px-3 py-2 text-xs font-medium text-danger">
            Não foi possível buscar publicações. Tente novamente.
          </p>
        )}
        {group.state === "empty" && (
          <div className="flex flex-col items-center px-4 py-6 text-center">
            <IconBadge icon={SearchX} tone="neutral" size="lg" className="mb-2" />
            <p className="text-sm font-semibold text-ink">Nenhum resultado para “{query}”</p>
            <p className="mt-1 text-xs text-ink-muted">
              Tente outro termo ou use “Ver todos os resultados” abaixo.
            </p>
          </div>
        )}
      </div>
    </div>
  );

  const resultsContent = groups.length === 0 ? (
    <div className="flex flex-col items-center px-4 py-10 text-center">
      <IconBadge icon={Search} tone="primary" size="lg" className="mb-3" />
      <p className="text-sm font-semibold text-ink">Comece a digitar para buscar</p>
      <p className="mt-1 text-xs text-ink-muted">
        Encontre publicações, navegue entre páginas ou repita uma busca recente.
      </p>
    </div>
  ) : (
    groups.map(renderGroup)
  );

  const inputField = (
    <input
      ref={inputRef}
      role="combobox"
      aria-expanded={flatEntries.length > 0}
      aria-controls={LISTBOX_ID}
      aria-activedescendant={activeOptionId}
      aria-label="Buscar publicações, páginas e ações"
      value={query}
      onChange={(event) => setQuery(event.target.value)}
      placeholder="Buscar publicações, páginas e ações..."
      autoComplete="off"
      spellCheck={false}
      className="min-w-0 flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-muted md:text-[17px]"
    />
  );

  const clearButton = query ? (
    <button
      type="button"
      onClick={() => {
        setQuery("");
        inputRef.current?.focus();
      }}
      aria-label="Limpar busca"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink motion-fast"
    >
      <X className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
    </button>
  ) : null;

  const announcementNode = (
    <div aria-live="polite" className="sr-only">
      {announcement}
    </div>
  );

  // Mobile: folha inferior que sobe de baixo com fundo escurecido.
  if (!isDesktop) {
    return createPortal(
      <AnimatePresence>
        {isOpen && (
          <React.Fragment>
            <motion.div
              aria-hidden="true"
              onClick={onClose}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0.15 : 0.2 }}
              className="fixed inset-0 z-[60] bg-black/60"
            />
            <motion.div
              role="search"
              aria-label="Busca global"
              onKeyDown={handleKeyDown}
              initial={prefersReducedMotion ? { opacity: 0 } : { y: "100%", opacity: 0.6 }}
              animate={{ y: 0, opacity: 1 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { y: "100%", opacity: 0, transition: { duration: 0.22, ease: [0.32, 0.72, 0, 1] } }
              }
              transition={{
                duration: prefersReducedMotion ? 0.15 : 0.3,
                ease: [0.32, 0.72, 0, 1],
              }}
              className="fixed inset-x-0 bottom-0 z-[61] flex max-h-[85dvh] flex-col overflow-hidden rounded-t-[24px] border-t border-line bg-surface pb-[env(safe-area-inset-bottom,0px)] shadow-ih-lg"
            >
              <div className="flex justify-center pb-1 pt-2.5" aria-hidden="true">
                <div className="h-1 w-10 rounded-full bg-ink-muted/40" />
              </div>
              <div className="flex h-14 items-center gap-3 border-b border-line px-4">
                <Search className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={2.5} aria-hidden="true" />
                {inputField}
                {clearButton}
              </div>
              {announcementNode}
              <div
                id={LISTBOX_ID}
                role="listbox"
                aria-label="Resultados da busca"
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2"
              >
                {resultsContent}
              </div>
            </motion.div>
          </React.Fragment>
        )}
      </AnimatePresence>,
      document.body
    );
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="search"
          aria-label="Busca global"
          onKeyDown={handleKeyDown}
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0 }
              : { opacity: 0, y: 12, transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] } }
          }
          transition={{ duration: prefersReducedMotion ? 0.15 : 0.28, ease: [0.32, 0.72, 0, 1] }}
          className="mx-auto w-full max-w-[640px] pt-2 md:pt-10"
        >
          <div className="overflow-hidden rounded-[24px] border border-line bg-surface">
            <div className="flex h-16 items-center gap-3 border-b border-line px-5">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={2.5} aria-hidden="true" />
              {inputField}
              {clearButton}
              <kbd className="hidden h-5 min-w-5 shrink-0 items-center justify-center rounded-md border border-line bg-surface-muted px-1.5 text-[10px] font-semibold text-ink-muted md:inline-flex">
                Esc
              </kbd>
            </div>

            {announcementNode}

            <div
              id={LISTBOX_ID}
              role="listbox"
              aria-label="Resultados da busca"
              className="max-h-[65dvh] overflow-y-auto p-2"
            >
              {resultsContent}
            </div>

            <div className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-[11px] text-ink-muted md:flex">
              <span className="inline-flex items-center gap-1.5">
                <Kbd>↑</Kbd>
                <Kbd>↓</Kbd> navegar
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Enter</Kbd> abrir
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Esc</Kbd> fechar
              </span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
