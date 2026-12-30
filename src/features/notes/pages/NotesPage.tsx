import { Plus, StickyNote, X } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import { usePermission } from "@/core/security/usePermission.js";
import {
  Button,
  EmptyState,
  PageHeader,
  SectionPanel,
  SegmentedControl,
  Skeleton,
  useConfirm,
  useToast,
} from "@/shared/components";
import { RefNoteIcon, RefPlusIcon, RefSearchIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { Note } from "@/shared/types";

import { NoteFormSheet } from "../components/NoteFormSheet.js";
import { NoteRow } from "../components/NoteRow.js";
import { deleteNote, subscribeNotes, updateNote } from "../services/notes.js";

type Filter = "ALL" | "ANOTACAO" | "OBSERVACAO" | "PINNED";

const FILTER_OPTIONS: { value: Filter; label: string }[] = [
  { value: "ALL", label: "Todas" },
  { value: "ANOTACAO", label: "Anotações" },
  { value: "OBSERVACAO", label: "Observações" },
  { value: "PINNED", label: "Fixadas" },
];

export const NotesPage: React.FC = () => {
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const canCreate = usePermission("create");
  const canEdit = usePermission("edit");

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    return subscribeNotes(
      (list) => {
        setNotes(list);
        setLoading(false);
      },
      () => {
        setLoadError("Não foi possível carregar as anotações. Verifique a conexão e tente novamente.");
        setLoading(false);
      }
    );
  }, [refreshKey]);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    return notes.filter((note) => {
      if (filter === "PINNED" && !note.pinned) return false;
      if ((filter === "ANOTACAO" || filter === "OBSERVACAO") && note.type !== filter) return false;
      if (!term) return true;
      return (
        note.title.toLocaleLowerCase("pt-BR").includes(term) ||
        note.text.toLocaleLowerCase("pt-BR").includes(term)
      );
    });
  }, [notes, search, filter]);

  const openCreate = () => {
    setEditing(null);
    setSheetOpen(true);
  };

  const openEdit = (note: Note) => {
    setEditing(note);
    setSheetOpen(true);
  };

  const handleTogglePin = async (note: Note) => {
    try {
      await updateNote(note.id, {
        title: note.title,
        text: note.text,
        type: note.type,
        pinned: !note.pinned,
        itemId: note.itemId,
      });
      showToast(note.pinned ? "Anotação desafixada." : "Anotação fixada.", "success");
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : "Não foi possível atualizar a anotação.",
        "error"
      );
    }
  };

  const handleDelete = async (note: Note) => {
    const accepted = await confirm({
      title: "Excluir anotação",
      description: `Excluir "${note.title}"? Esta ação não pode ser desfeita.`,
      confirmText: "Excluir",
      variant: "danger",
      onConfirm: async () => {
        await deleteNote(note.id);
      },
    });
    if (accepted) showToast("Anotação excluída.", "success");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={RefNoteIcon}
        accent={SECTION_TONES.notes.accent}
        title="Anotações"
        description="Anotações e observações da equipe, com vínculo opcional a publicações."
        primaryAction={
          canCreate ? (
            <Button onClick={openCreate}>
              <RefPlusIcon size={17} strokeWidth={1.7} />
              Nova anotação
            </Button>
          ) : undefined
        }
      />

      <SectionPanel
        accent={SECTION_TONES.notes.accent}
        title="Registros"
        className="!p-0"
      >
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <label className="ih-search w-full lg:max-w-sm">
              <RefSearchIcon size={17} aria-hidden="true" />
              <input
                type="text"
                placeholder="Buscar anotações..."
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                aria-label="Buscar anotações"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Limpar busca"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink motion-fast"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </label>
            <SegmentedControl
              ariaLabel="Filtrar anotações"
              options={FILTER_OPTIONS}
              value={filter}
              onChange={setFilter}
            />
          </div>
        </div>
        <div className="space-y-3 px-4 pb-4 sm:px-5 sm:pb-5">
          {loading ? (
            <div className="space-y-3" aria-label="Carregando anotações">
              {[0, 1, 2].map((index) => (
                <Skeleton key={index} className="h-24 w-full rounded-2xl" />
              ))}
            </div>
          ) : loadError ? (
            <div className="rounded-xl border border-danger/30 bg-danger/5 p-6 text-center">
              <p role="alert" className="text-sm font-medium text-danger">
                {loadError}
              </p>
              <Button
                className="mt-4"
                variant="outline"
                onClick={() => setRefreshKey((key) => key + 1)}
              >
                Tentar novamente
              </Button>
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={StickyNote}
              title={notes.length === 0 ? "Nenhuma anotação ainda" : "Nenhuma anotação encontrada"}
              description={
                notes.length === 0
                  ? "Registre a primeira anotação ou observação da equipe."
                  : "Ajuste a busca ou os filtros para encontrar anotações."
              }
              action={
                canCreate && notes.length === 0 ? (
                  <Button onClick={openCreate}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Criar primeira anotação
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="ih-stagger space-y-3">
              {filtered.map((note) => (
                <NoteRow
                  key={note.id}
                  note={note}
                  canEdit={canEdit}
                  onEdit={openEdit}
                  onTogglePin={(entry) => void handleTogglePin(entry)}
                  onDelete={(entry) => void handleDelete(entry)}
                />
              ))}
            </div>
          )}
        </div>
      </SectionPanel>

      <NoteFormSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        note={editing}
        onSaved={() => setSheetOpen(false)}
      />
      {dialog}
    </div>
  );
};
