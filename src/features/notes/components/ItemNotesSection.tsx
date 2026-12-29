import { Plus, StickyNote } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import { usePermission } from "@/core/security/usePermission.js";
import { Button, Card, SectionCardHeader, Skeleton, useConfirm, useToast } from "@/shared/components";
import type { Item, Note } from "@/shared/types";

import { deleteNote, subscribeNotes, updateNote } from "../services/notes.js";
import { NoteFormSheet } from "./NoteFormSheet.js";
import { NoteRow } from "./NoteRow.js";

interface ItemNotesSectionProps {
  item: Item;
}

/** Anotações vinculadas a uma publicação, com criação/edição/exclusão. */
export const ItemNotesSection: React.FC<ItemNotesSectionProps> = ({ item }) => {
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const canCreate = usePermission("create");
  const canEdit = usePermission("edit");

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    return subscribeNotes(
      (list) => {
        setNotes(list.filter((note) => note.itemId === item.id));
        setLoading(false);
      },
      () => {
        setLoadError("Não foi possível carregar as anotações desta publicação.");
        setLoading(false);
      }
    );
  }, [item.id]);

  const sorted = useMemo(() => notes, [notes]);

  const openCreate = () => {
    setEditing(null);
    setSheetOpen(true);
  };

  const handleEdit = (note: Note) => {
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
    <Card className="!p-0">
      <SectionCardHeader
        icon={StickyNote}
        tone="primary"
        title="Anotações"
        description="Registros vinculados a esta publicação."
        action={
          canCreate ? (
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Adicionar anotação
            </Button>
          ) : undefined
        }
      />
      <div className="space-y-3 p-5 sm:p-6">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-2xl" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        ) : loadError ? (
          <p role="alert" className="text-sm font-medium text-danger">
            {loadError}
          </p>
        ) : sorted.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line-strong bg-surface-muted/30 px-4 py-6 text-center text-sm text-ink-secondary">
            Nenhuma anotação vinculada a esta publicação.
          </p>
        ) : (
          sorted.map((note) => (
            <NoteRow
              key={note.id}
              note={note}
              canEdit={canEdit}
              onEdit={handleEdit}
              onTogglePin={(entry) => void handleTogglePin(entry)}
              onDelete={(entry) => void handleDelete(entry)}
            />
          ))
        )}
      </div>
      <NoteFormSheet
        isOpen={sheetOpen}
        onClose={() => setSheetOpen(false)}
        note={editing}
        fixedItem={{ id: item.id, name: item.name }}
        onSaved={() => setSheetOpen(false)}
      />
      {dialog}
    </Card>
  );
};
