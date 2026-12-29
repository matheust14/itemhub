import { Plus, Search, StickyNote } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import { usePermission } from "@/core/security/usePermission.js";
import {
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  SectionCardHeader,
  SegmentedControl,
  Skeleton,
  useConfirm,
  useToast,
} from "@/shared/components";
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
        icon={StickyNote}
        title="Anotações"
        description="Anotações e observações da equipe, com vínculo opcional a publicações."
        primaryAction={
          canCreate ? (
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Nova anotação
            </Button>
          ) : undefined
        }
      />

      <Card className="!p-0">
        <SectionCardHeader
          icon={StickyNote}
          tone="primary"
          title="Registros"
          description="Busque por título ou texto e filtre por tipo."
          action={
            <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:justify-end">
              <div className="sm:w-64">
                <Input
                  type="text"
                  placeholder="Buscar anotações..."
                  inputMode="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  aria-label="Buscar anotações"
                  icon={<Search className="w-4 h-4" />}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <SegmentedControl
                ariaLabel="Filtrar anotações"
                options={FILTER_OPTIONS}
                value={filter}
                onChange={setFilter}
              />
            </div>
          }
        />
        <div className="space-y-3 p-5 sm:p-6">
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
      </Card>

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
