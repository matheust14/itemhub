import type { AnalysisChatMessage } from "../components/AnalysisChat.js";

export interface StoredChatConversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: AnalysisChatMessage[];
}

const MAX_CONVERSATIONS = 30;
const MAX_MESSAGES = 200;
const MAX_TITLE_LENGTH = 60;

function storageKey(userId?: string): string {
  return `itemhub-ai-chats:${userId ?? "anon"}`;
}

export function loadChatConversations(userId?: string): StoredChatConversation[] {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is StoredChatConversation =>
        typeof entry === "object" &&
        entry !== null &&
        typeof (entry as StoredChatConversation).id === "string" &&
        Array.isArray((entry as StoredChatConversation).messages)
    );
  } catch {
    return [];
  }
}

export function saveChatConversation(userId: string | undefined, conversation: StoredChatConversation): void {
  try {
    const next = [
      conversation,
      ...loadChatConversations(userId).filter((entry) => entry.id !== conversation.id),
    ]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, MAX_CONVERSATIONS);
    window.localStorage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // armazenamento cheio ou indisponível: ignora sem quebrar o chat
  }
}

export function renameChatConversation(userId: string | undefined, id: string, title: string): void {
  try {
    const trimmed = title.trim().slice(0, MAX_TITLE_LENGTH);
    if (!trimmed) return;
    const next = loadChatConversations(userId).map((entry) =>
      entry.id === id ? { ...entry, title: trimmed, updatedAt: Date.now() } : entry
    );
    window.localStorage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // ignora erros de storage
  }
}

export function deleteChatConversation(userId: string | undefined, id: string): void {
  try {
    const next = loadChatConversations(userId).filter((entry) => entry.id !== id);
    window.localStorage.setItem(storageKey(userId), JSON.stringify(next));
  } catch {
    // ignora erros de storage
  }
}

export function buildChatConversation(id: string, messages: AnalysisChatMessage[]): StoredChatConversation {
  const firstUserMessage = messages.find((message) => message.role === "user");
  const title = firstUserMessage
    ? firstUserMessage.content.length > MAX_TITLE_LENGTH
      ? `${firstUserMessage.content.slice(0, MAX_TITLE_LENGTH).trimEnd()}…`
      : firstUserMessage.content
    : "Conversa sem título";
  return {
    id,
    title,
    updatedAt: Date.now(),
    messages: messages.slice(-MAX_MESSAGES),
  };
}
