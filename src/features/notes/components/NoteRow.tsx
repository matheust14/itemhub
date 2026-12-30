import { Pencil, Pin, PinOff, Trash2 } from "lucide-react";
import React from "react";

import { Button } from "@/shared/components";
import type { Note } from "@/shared/types";

interface NoteRowProps {
  note: Note;
  canEdit: boolean;
  onEdit: (note: Note) => void;
  onTogglePin: (note: Note) => void;
  onDelete: (note: Note) => void;
}

const TYPE_BADGE: Record<Note["type"], { label: string; className: string }> = {
  ANOTACAO: {
    label: "Anotação",
    className: "border-primary/25 bg-primary/10 text-primary-text",
  },
  OBSERVACAO: {
    label: "Observação",
    className: "border-accent/25 bg-accent/10 text-accent",
  },
};

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
}

/** Linha limpa de anotação: título, trecho, tipo, data, autor e ações. */
export const NoteRow: React.FC<NoteRowProps> = ({ note, canEdit, onEdit, onTogglePin, onDelete }) => {
  const badge = TYPE_BADGE[note.type] ?? TYPE_BADGE.ANOTACAO;
  const excerpt = note.text.trim();

  return (
    <article className="rounded-2xl border border-line bg-surface px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="truncate text-sm font-semibold text-ink">{note.title}</h3>
            <span
              className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badge.className}`}
            >
              {badge.label}
            </span>
            {note.pinned && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-warning/25 bg-warning/10 px-2 py-0.5 text-[10px] font-semibold text-warning">
                <Pin className="h-2.5 w-2.5" aria-hidden="true" />
                Fixada
              </span>
            )}
          </div>
          {excerpt && (
            <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-secondary">{excerpt}</p>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-muted">
            <span className="tabular-nums">{formatDate(note.createdAt)}</span>
            {note.authorName && <span>· {note.authorName}</span>}
            {note.itemName && <span className="truncate">· {note.itemName}</span>}
            {note.updatedAt && note.updatedAt !== note.createdAt && <span>· editada</span>}
          </p>
        </div>
        {canEdit && (
          <div className="flex shrink-0 items-center gap-0.5">
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onTogglePin(note)}
              aria-label={note.pinned ? "Desafixar anotação" : "Fixar anotação"}
              title={note.pinned ? "Desafixar" : "Fixar"}
            >
              {note.pinned ? (
                <PinOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Pin className="h-4 w-4" aria-hidden="true" />
              )}
            </Button>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onEdit(note)}
              aria-label="Editar anotação"
              title="Editar"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => onDelete(note)}
              aria-label="Excluir anotação"
              title="Excluir"
              className="text-danger hover:bg-danger/10 hover:text-danger"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </div>
    </article>
  );
};
