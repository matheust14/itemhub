import {
  collection,
  type DocumentData,
  getDocs,
  limit,
  onSnapshot,
  query,
  type Unsubscribe,
  where,
} from "firebase/firestore";

import { db } from "@/core/firebase";
import { backendRequest, jsonBody } from "@/services/backend.js";
import type { Note, NoteType } from "@/shared/types";

const NOTES_LIMIT = 500;

export interface NoteInput {
  title: string;
  text: string;
  type: NoteType;
  pinned: boolean;
  itemId?: string;
}

function toIso(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    return (value.toDate() as Date).toISOString();
  }
  if (value instanceof Date) return value.toISOString();
  return new Date(String(value)).toISOString();
}

export function toNote(id: string, data: DocumentData): Note {
  const tipo = String(data.tipo ?? "ANOTACAO");
  return {
    id,
    title: String(data.titulo ?? ""),
    text: String(data.texto ?? ""),
    type: tipo === "OBSERVACAO" ? "OBSERVACAO" : "ANOTACAO",
    pinned: data.fixada === true,
    itemId: typeof data.publicacaoId === "string" && data.publicacaoId ? data.publicacaoId : undefined,
    itemName:
      typeof data.publicacaoNome === "string" && data.publicacaoNome
        ? data.publicacaoNome
        : undefined,
    authorId: String(data.criadoPor ?? ""),
    authorName:
      typeof data.criadoPorNome === "string" && data.criadoPorNome
        ? data.criadoPorNome
        : undefined,
    createdAt: toIso(data.criadoEm),
    updatedAt: data.atualizadoEm ? toIso(data.atualizadoEm) : undefined,
  };
}

function sortNotes(notes: Note[]): Note[] {
  return [...notes].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt.localeCompare(a.createdAt)
  );
}

/** Assinatura em tempo real de todas as anotações (fixadas primeiro, depois recentes). */
export function subscribeNotes(
  onChange: (notes: Note[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  return onSnapshot(
    query(collection(db, "notes"), limit(NOTES_LIMIT)),
    (snapshot) => onChange(sortNotes(snapshot.docs.map((entry) => toNote(entry.id, entry.data())))),
    (error) => {
      console.error("Falha ao acompanhar anotações:", error);
      onError?.(error);
    }
  );
}

/** Anotações vinculadas a uma publicação (leitura única). */
export async function listNotesForItem(itemId: string): Promise<Note[]> {
  const snapshot = await getDocs(
    query(collection(db, "notes"), where("publicacaoId", "==", itemId), limit(200))
  );
  return sortNotes(snapshot.docs.map((entry) => toNote(entry.id, entry.data())));
}

export async function createNote(input: NoteInput): Promise<Note> {
  return backendRequest<Note>("/api/notes", {
    method: "POST",
    body: jsonBody(input),
  });
}

export async function updateNote(id: string, input: NoteInput): Promise<Note> {
  return backendRequest<Note>(`/api/notes/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: jsonBody(input),
  });
}

export async function deleteNote(id: string): Promise<void> {
  await backendRequest(`/api/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
}
