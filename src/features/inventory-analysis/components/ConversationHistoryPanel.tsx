import { Pencil, Plus, Search, Trash2, X } from "lucide-react";
import React, { useEffect, useMemo, useRef, useState } from "react";

import { renameChatConversation, type StoredChatConversation } from "../services/chatHistory.js";

interface ConversationHistoryPanelProps {
  open: boolean;
  conversations: StoredChatConversation[];
  activeId: string | null;
  userId?: string;
  onClose: () => void;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  onRenamed: (id: string, title: string) => void;
}

type GroupKey = "today" | "yesterday" | "week" | "older";

const GROUP_LABELS: Record<GroupKey, string> = {
  today: "Hoje",
  yesterday: "Ontem",
  week: "Últimos 7 dias",
  older: "Anteriores",
};

function groupKeyFor(timestamp: number): GroupKey {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  if (timestamp >= startOfToday) return "today";
  if (timestamp >= startOfYesterday) return "yesterday";
  if (timestamp >= startOfToday - 7 * 24 * 60 * 60 * 1000) return "week";
  return "older";
}

function formatDate(timestamp: number): string {
  const date = new Date(timestamp);
  const now = new Date();
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

export const ConversationHistoryPanel: React.FC<ConversationHistoryPanelProps> = ({
  open,
  conversations,
  activeId,
  userId,
  onClose,
  onSelect,
  onNew,
  onDelete,
  onRenamed,
}) => {
  const [query, setQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const renameInputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<{ pointerId: number; startY: number; lastY: number; lastT: number; velocity: number } | null>(
    null
  );

  useEffect(() => {
    if (!open) {
      setQuery("");
      setRenamingId(null);
      setConfirmingId(null);
      setDragY(0);
      setDragging(false);
      dragRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  const handleDragStart = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if ((event.target as HTMLElement).closest("button")) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      lastY: event.clientY,
      lastT: event.timeStamp,
      velocity: 0,
    };
    setDragging(true);
    event.currentTarget.setPointerCapture?.(event.pointerId);
  };

  const handleDragMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    const delta = Math.max(0, event.clientY - drag.startY);
    const elapsed = event.timeStamp - drag.lastT;
    if (elapsed > 0) drag.velocity = (event.clientY - drag.lastY) / elapsed;
    drag.lastY = event.clientY;
    drag.lastT = event.timeStamp;
    setDragY(delta);
  };

  const handleDragEnd = (event: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || event.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    setDragging(false);
    const height = panelRef.current?.offsetHeight ?? 0;
    if (dragY > height * 0.3 || drag.velocity > 0.5) {
      onClose();
    } else {
      setDragY(0);
    }
  };

  useEffect(() => {
    if (renamingId) renameInputRef.current?.focus();
  }, [renamingId]);

  const groups = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    const filtered = normalized
      ? conversations.filter((entry) => entry.title.toLowerCase().includes(normalized))
      : conversations;
    const buckets: Record<GroupKey, StoredChatConversation[]> = {
      today: [],
      yesterday: [],
      week: [],
      older: [],
    };
    for (const entry of filtered) buckets[groupKeyFor(entry.updatedAt)].push(entry);
    return (Object.keys(buckets) as GroupKey[])
      .filter((key) => buckets[key].length > 0)
      .map((key) => ({ key, label: GROUP_LABELS[key], items: buckets[key] }));
  }, [conversations, query]);

  const commitRename = (id: string) => {
    const title = renameValue.trim();
    setRenamingId(null);
    if (!title) return;
    renameChatConversation(userId, id, title);
    onRenamed(id, title);
  };

  return (
    <>
      <div
        className={`ai-chat-overlay ${open ? "ai-chat-overlay--open" : ""}`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        ref={panelRef}
        className={`ai-chat-drawer ${open ? "ai-chat-drawer--open" : ""} ${
          dragging ? "ai-chat-drawer--dragging" : ""
        }`}
        style={open && dragY > 0 ? { transform: `translateY(${dragY}px)` } : undefined}
        role="dialog"
        aria-modal="true"
        aria-label="Conversas anteriores"
      >
        <div
          className="ai-chat-drawer-grip"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
          aria-hidden="true"
        />
        <div
          className="ai-chat-drawer-head"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={handleDragEnd}
          onPointerCancel={handleDragEnd}
        >
          <h2 className="ai-chat-drawer-title">Conversas</h2>
          <button type="button" className="ai-chat-icon-btn" onClick={onClose} aria-label="Fechar histórico">
            <X size={18} />
          </button>
        </div>

        <button type="button" className="ai-chat-new" onClick={onNew}>
          <Plus size={16} aria-hidden="true" />
          Nova conversa
        </button>

        <div className="ai-chat-drawer-search-wrap">
          <Search size={14} className="ai-chat-drawer-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="ai-chat-drawer-search"
            placeholder="Buscar conversas..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Buscar conversas"
          />
        </div>

        <div className="ai-chat-drawer-list">
          {groups.length === 0 ? (
            <p className="ai-chat-drawer-empty">
              {query ? "Nenhuma conversa encontrada." : "Nenhuma conversa ainda."}
            </p>
          ) : (
            groups.map((group) => (
              <section key={group.key} className="ai-chat-drawer-group">
                <h3 className="ai-chat-drawer-group-label">{group.label}</h3>
                <ul className="ai-chat-drawer-items">
                  {group.items.map((conversation) => (
                    <li
                      key={conversation.id}
                      className={`ai-chat-drawer-item ${
                        conversation.id === activeId ? "ai-chat-drawer-item--active" : ""
                      }`}
                    >
                      {renamingId === conversation.id ? (
                        <input
                          ref={renameInputRef}
                          className="ai-chat-drawer-rename"
                          value={renameValue}
                          maxLength={60}
                          onChange={(event) => setRenameValue(event.target.value)}
                          onBlur={() => commitRename(conversation.id)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") commitRename(conversation.id);
                            if (event.key === "Escape") setRenamingId(null);
                          }}
                          aria-label="Renomear conversa"
                        />
                      ) : (
                        <button
                          type="button"
                          className="ai-chat-drawer-select"
                          onClick={() => onSelect(conversation.id)}
                        >
                          <span className="ai-chat-drawer-item-title">{conversation.title}</span>
                          <span className="ai-chat-drawer-item-date">
                            {formatDate(conversation.updatedAt)}
                          </span>
                        </button>
                      )}

                      {renamingId !== conversation.id &&
                        (confirmingId === conversation.id ? (
                          <span className="ai-chat-drawer-confirm">
                            <button
                              type="button"
                              className="ai-chat-drawer-confirm-yes"
                              onClick={() => {
                                setConfirmingId(null);
                                onDelete(conversation.id);
                              }}
                            >
                              Excluir
                            </button>
                            <button
                              type="button"
                              className="ai-chat-drawer-confirm-no"
                              onClick={() => setConfirmingId(null)}
                              aria-label="Cancelar exclusão"
                            >
                              <X size={13} aria-hidden="true" />
                            </button>
                          </span>
                        ) : (
                          <span className="ai-chat-drawer-tools">
                            <button
                              type="button"
                              className="ai-chat-drawer-tool"
                              onClick={() => {
                                setRenamingId(conversation.id);
                                setRenameValue(conversation.title);
                              }}
                              aria-label="Renomear conversa"
                              title="Renomear"
                            >
                              <Pencil size={14} aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              className="ai-chat-drawer-tool ai-chat-drawer-tool--danger"
                              onClick={() => setConfirmingId(conversation.id)}
                              aria-label="Excluir conversa"
                              title="Excluir"
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      </aside>
    </>
  );
};
