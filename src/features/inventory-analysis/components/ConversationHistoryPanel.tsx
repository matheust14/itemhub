import { Plus, Trash2, X } from "lucide-react";
import React from "react";

import type { StoredChatConversation } from "../services/chatHistory.js";

interface ConversationHistoryPanelProps {
  open: boolean;
  conversations: StoredChatConversation[];
  activeId: string | null;
  onClose: () => void;
  onSelect: (conversation: StoredChatConversation) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
}

function formatChatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const today = new Date();
  const startOfDay = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const diffDays = Math.round((startOfDay(today) - startOfDay(date)) / 86_400_000);
  if (diffDays <= 0) return "Hoje";
  if (diffDays === 1) return "Ontem";
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export const ConversationHistoryPanel: React.FC<ConversationHistoryPanelProps> = ({
  open,
  conversations,
  activeId,
  onClose,
  onSelect,
  onNew,
  onDelete,
}) => {
  if (!open) return null;

  return (
    <>
      <div className="ai-chat-overlay" onClick={onClose} aria-hidden="true" />
      <aside className="ai-chat-drawer" role="dialog" aria-label="Conversas anteriores">
        <header className="ai-chat-drawer-head">
          <h2 className="ai-chat-drawer-title">Conversas</h2>
          <button
            type="button"
            className="ai-chat-icon-btn"
            onClick={onClose}
            aria-label="Fechar histórico de conversas"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <button type="button" className="ai-chat-new" onClick={onNew}>
          <Plus size={16} aria-hidden="true" />
          Nova conversa
        </button>

        {conversations.length === 0 ? (
          <p className="ai-chat-drawer-empty">Nenhuma conversa anterior ainda.</p>
        ) : (
          <ul className="ai-chat-drawer-list">
            {conversations.map((conversation) => (
              <li key={conversation.id} className="ai-chat-drawer-item">
                <button
                  type="button"
                  className={`ai-chat-drawer-select${
                    conversation.id === activeId ? " ai-chat-drawer-select--active" : ""
                  }`}
                  onClick={() => onSelect(conversation)}
                >
                  <span className="ai-chat-drawer-item-title">{conversation.title}</span>
                  <span className="ai-chat-drawer-item-date">
                    {formatChatDate(conversation.updatedAt)}
                  </span>
                </button>
                <button
                  type="button"
                  className="ai-chat-drawer-delete"
                  onClick={() => onDelete(conversation.id)}
                  aria-label={`Excluir conversa: ${conversation.title}`}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </>
  );
};
