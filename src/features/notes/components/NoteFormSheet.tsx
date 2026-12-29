import React, { useEffect, useState } from "react";

import { listItems } from "@/services/items.js";
import {
  Button,
  Input,
  Modal,
  ModalFooter,
  SegmentedControl,
  Select,
  Textarea,
  useToast,
} from "@/shared/components";
import type { Item, Note, NoteType } from "@/shared/types";

import { createNote, type NoteInput,updateNote } from "../services/notes.js";

interface NoteFormSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** Anotação em edição; `null` cria uma nova. */
  note: Note | null;
  /** Publicação fixa quando o formulário abre a partir da ficha do item. */
  fixedItem?: { id: string; name: string };
  onSaved: (note: Note) => void;
}

const TYPE_OPTIONS: { value: NoteType; label: string }[] = [
  { value: "ANOTACAO", label: "Anotação" },
  { value: "OBSERVACAO", label: "Observação" },
];

export const NoteFormSheet: React.FC<NoteFormSheetProps> = ({
  isOpen,
  onClose,
  note,
  fixedItem,
  onSaved,
}) => {
  const { showToast } = useToast();
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [type, setType] = useState<NoteType>("ANOTACAO");
  const [itemId, setItemId] = useState("");
  const [items, setItems] = useState<Item[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setTitle(note?.title ?? "");
    setText(note?.text ?? "");
    setType(note?.type ?? "ANOTACAO");
    setItemId(note?.itemId ?? fixedItem?.id ?? "");
    setError("");
    setSaving(false);
    let cancelled = false;
    listItems()
      .then((list) => {
        if (!cancelled) setItems(list);
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, note, fixedItem]);

  const handleClose = () => {
    if (!saving) onClose();
  };

  const handleSubmit = async () => {
    if (saving) return;
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError("Informe um título para a anotação.");
      return;
    }
    const input: NoteInput = {
      title: trimmedTitle,
      text: text.trim(),
      type,
      pinned: note?.pinned ?? false,
      itemId: itemId || undefined,
    };
    setSaving(true);
    setError("");
    try {
      const saved = note ? await updateNote(note.id, input) : await createNote(input);
      showToast(note ? "Anotação atualizada." : "Anotação criada.", "success");
      onSaved(saved);
      onClose();
    } catch (err) {
      // Mantém o texto digitado: o painel continua aberto com o rascunho.
      setError(
        err instanceof Error ? err.message : "Não foi possível salvar a anotação. Tente novamente."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={note ? "Editar anotação" : "Nova anotação"}
      description="Registre observações soltas ou vinculadas a uma publicação."
      size="sm"
      isLoading={saving}
      footer={
        <ModalFooter>
          <div className="flex gap-2.5">
            <Button variant="outline" className="flex-1" onClick={handleClose} disabled={saving}>
              Cancelar
            </Button>
            <Button className="flex-1" onClick={() => void handleSubmit()} isLoading={saving}>
              {note ? "Salvar alterações" : "Criar anotação"}
            </Button>
          </div>
        </ModalFooter>
      }
    >
      <div className="space-y-4">
        <Input
          label="Título"
          required
          maxLength={160}
          placeholder="Ex.: Devolução do exemplar emprestado"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          autoFocus
        />
        <Textarea
          label="Texto"
          rows={6}
          maxLength={8000}
          placeholder="Escreva o conteúdo da anotação..."
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div>
          <span className="mb-1.5 block text-[13px] font-medium leading-snug text-ink-secondary">
            Tipo
          </span>
          <SegmentedControl
            ariaLabel="Tipo da anotação"
            options={TYPE_OPTIONS}
            value={type}
            onChange={setType}
            className="w-full"
          />
        </div>
        {fixedItem ? (
          <div className="rounded-xl border border-line bg-surface-muted/40 px-3.5 py-3">
            <span className="block text-[11px] font-medium uppercase tracking-wide text-ink-muted">
              Publicação vinculada
            </span>
            <span className="mt-0.5 block truncate text-sm font-medium text-ink">
              {fixedItem.name}
            </span>
          </div>
        ) : (
          <Select
            label="Publicação vinculada (opcional)"
            value={itemId}
            onChange={(event) => setItemId(event.target.value)}
          >
            <option value="">Nenhuma</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} · {item.code}
              </option>
            ))}
          </Select>
        )}
        {error && (
          <p role="alert" className="rounded-xl border border-danger/30 bg-danger/5 px-3.5 py-2.5 text-sm font-medium text-danger">
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
};
