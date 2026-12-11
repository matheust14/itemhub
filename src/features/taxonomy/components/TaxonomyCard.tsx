import { Check, ExternalLink, MoreHorizontal, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Attribution } from "@/shared/components";
import type { Category, Location } from "@/shared/types";

import { TAXONOMY_KINDS, type TaxonomyKindId } from "./taxonomyConfig.js";

export interface TaxonomyRecordStats {
  titles: number;
  exemplares: number;
  related: string[];
  relatedTotal: number;
}

export interface TaxonomyCardProps {
  kind: TaxonomyKindId;
  record: Category | Location;
  stats?: TaxonomyRecordStats;
  statsLoading: boolean;
  canManage: boolean;
  busy: boolean;
  isEditing: boolean;
  editName: string;
  onEditNameChange: (value: string) => void;
  onStartEdit: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  onDelete: () => void;
  onViewItems: () => void;
}

function formatCount(value: number): string {
  return value.toLocaleString("pt-BR");
}

export function TaxonomyCard({
  kind,
  record,
  stats,
  statsLoading,
  canManage,
  busy,
  isEditing,
  editName,
  onEditNameChange,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onDelete,
  onViewItems,
}: TaxonomyCardProps) {
  const config = TAXONOMY_KINDS[kind];
  const Icon = config.icon;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [menuOpen]);

  return (
    <article
      className="group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-ih-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-ih-md motion-fast"
      onClick={isEditing ? undefined : onViewItems}
      role={isEditing ? undefined : "link"}
      tabIndex={isEditing ? undefined : 0}
      onKeyDown={
        isEditing
          ? undefined
          : (event) => {
              if (event.key === "Enter" && (event.target as HTMLElement) === event.currentTarget) {
                onViewItems();
              }
            }
      }
      aria-label={isEditing ? undefined : `Ver publicações de ${record.name}`}
    >
      <span className={`block h-1 w-full ${config.accentSolid}`} aria-hidden="true" />

      <div className="flex flex-1 flex-col gap-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${config.accentBg} ${config.accentText}`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${config.accentBorder} ${config.accentText} ${config.accentBg}`}
          >
            {config.badge}
          </span>
        </div>

        {isEditing ? (
          <div className="flex items-center gap-1.5">
            <input
              autoFocus
              className="min-w-0 flex-1 rounded-lg border border-line-strong bg-surface px-2 py-1.5 text-sm text-ink focus:border-primary focus:outline-none"
              value={editName}
              onChange={(event) => onEditNameChange(event.target.value)}
              disabled={busy}
              aria-label={`Editar nome da ${config.singular}`}
            />
            <button
              type="button"
              disabled={busy}
              onClick={(event) => {
                event.stopPropagation();
                onSaveEdit();
              }}
              aria-label="Salvar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-success hover:bg-success/10 disabled:opacity-50"
            >
              <Check className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={(event) => {
                event.stopPropagation();
                void onCancelEdit();
              }}
              aria-label="Cancelar edição"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-danger hover:bg-danger/10 disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <>
            <h3
              className="line-clamp-2 min-h-10 text-sm font-semibold leading-5 text-ink"
              title={record.name}
            >
              {record.name}
            </h3>

            <p className="text-xs text-ink-secondary">
              {statsLoading || !stats ? (
                <span className="ih-skeleton inline-block h-3.5 w-24 rounded" aria-hidden="true" />
              ) : (
                <>
                  <strong className="font-semibold tabular-nums text-ink">{formatCount(stats.titles)}</strong>{" "}
                  {stats.titles === 1 ? "título" : "títulos"}
                  <span className="text-ink-muted"> · </span>
                  <strong className="font-semibold tabular-nums text-ink">
                    {formatCount(stats.exemplares)}
                  </strong>{" "}
                  ex.
                </>
              )}
            </p>

            {stats && stats.related.length > 0 && (
              <div className="flex flex-wrap gap-1" aria-label="Relações">
                {stats.related.map((name) => (
                  <span
                    key={name}
                    className="max-w-full truncate rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary"
                    title={name}
                  >
                    {name}
                  </span>
                ))}
                {stats.relatedTotal > stats.related.length && (
                  <span className="rounded-md bg-surface-muted px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
                    +{stats.relatedTotal - stats.related.length}
                  </span>
                )}
              </div>
            )}
          </>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          {isEditing ? (
            <span />
          ) : (
            <Attribution
              createdByName={record.createdByName}
              createdAt={record.createdAt}
              updatedByName={record.updatedByName}
              updatedAt={record.updatedAt}
            />
          )}

          {!isEditing && (
            <div className="relative shrink-0" ref={menuRef}>
              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  setMenuOpen((open) => !open);
                }}
                aria-label={`Ações de ${record.name}`}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink motion-fast"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-30 mt-1 w-44 overflow-hidden rounded-xl border border-line bg-surface-elevated py-1 shadow-ih-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenuOpen(false);
                      onViewItems();
                    }}
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-muted"
                  >
                    <ExternalLink className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                    Ver publicações
                  </button>
                  {canManage && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={busy}
                        onClick={(event) => {
                          event.stopPropagation();
                          setMenuOpen(false);
                          onStartEdit();
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
                      >
                        <Pencil className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
                        Editar
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        disabled={busy}
                        onClick={(event) => {
                          event.stopPropagation();
                          setMenuOpen(false);
                          onDelete();
                        }}
                        className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Excluir
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
