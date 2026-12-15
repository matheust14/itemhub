import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { AppNavMenu } from "@/app/layouts/AppNavMenu.js";
import { useAuth } from "@/hooks/useAuth.js";

import { AnalysisChat, type AnalysisChatMessage, type ComposerSeed } from "../components/AnalysisChat.js";
import { ConversationHistoryPanel } from "../components/ConversationHistoryPanel.js";
import {
  buildChatConversation,
  deleteChatConversation,
  loadChatConversations,
  renameChatConversation,
  saveChatConversation,
  type StoredChatConversation,
} from "../services/chatHistory.js";
import { sendInventoryChatMessage } from "../services/inventoryAnalysis.js";

const newMessageId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const AI_ERROR_TEXT = "Não consegui responder agora. Tente novamente.";
const MAX_HISTORY_MESSAGES = 12;

export const InventoryAnalysisPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<AnalysisChatMessage[]>([]);
  const [generating, setGenerating] = useState(false);
  const [streamMessageId, setStreamMessageId] = useState<string | null>(null);
  const [composerSeed, setComposerSeed] = useState<ComposerSeed | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [navMenuOpen, setNavMenuOpen] = useState(false);
  const [conversations, setConversations] = useState<StoredChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const sendingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const userId = user?.uid;

  useEffect(() => {
    setConversations(loadChatConversations(userId));
    activeIdRef.current = null;
    setActiveConversationId(null);
    setMessages([]);
    setStreamMessageId(null);
    setComposerSeed(null);
  }, [userId]);

  useEffect(() => {
    if (messages.length === 0) return;
    const id = activeIdRef.current ?? newMessageId();
    activeIdRef.current = id;
    setActiveConversationId(id);
    const conversation = buildChatConversation(id, messages);
    saveChatConversation(userId, conversation);
    setConversations(loadChatConversations(userId));
  }, [messages, userId]);

  const firstName = user?.displayName?.trim().split(/\s+/).filter(Boolean)[0] || "";

  const resetSession = useCallback(() => {
    abortRef.current?.abort();
    sendingRef.current = false;
    setGenerating(false);
    setStreamMessageId(null);
    setComposerSeed(null);
  }, []);

  const ask = useCallback(async (question: string, base: AnalysisChatMessage[], appendUser: boolean) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    const controller = new AbortController();
    abortRef.current = controller;

    if (appendUser) {
      setMessages((previous) => [...previous, { id: newMessageId(), role: "user", content: question }]);
    }
    setGenerating(true);
    setStreamMessageId(null);

    try {
      const history = base
        .filter((message) => !message.error)
        .slice(-MAX_HISTORY_MESSAGES)
        .map((message) => ({ role: message.role, content: message.content }));
      const result = await sendInventoryChatMessage(question, history, controller.signal);
      const replyId = newMessageId();
      setStreamMessageId(replyId);
      setMessages((previous) => [...previous, { id: replyId, role: "assistant", content: result.reply }]);
    } catch (error) {
      if ((error as Error | undefined)?.name !== "AbortError") {
        setMessages((previous) => [
          ...previous,
          {
            id: newMessageId(),
            role: "assistant",
            content: AI_ERROR_TEXT,
            error: true,
          },
        ]);
      }
    } finally {
      sendingRef.current = false;
      setGenerating(false);
      abortRef.current = null;
    }
  }, []);

  const send = useCallback(
    (text: string) => {
      const question = text.trim();
      if (!question || sendingRef.current) return;
      void ask(question, messages, true);
    },
    [ask, messages]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const regenerate = useCallback(() => {
    if (sendingRef.current) return;
    let lastUserIndex = -1;
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "user") {
        lastUserIndex = i;
        break;
      }
    }
    if (lastUserIndex < 0) return;
    const question = messages[lastUserIndex].content;
    const base = messages.slice(0, lastUserIndex);
    setMessages((previous) => previous.slice(0, lastUserIndex + 1));
    void ask(question, base, false);
  }, [ask, messages]);

  const editMessage = useCallback((message: AnalysisChatMessage) => {
    setMessages((previous) => {
      const index = previous.findIndex((entry) => entry.id === message.id);
      return index >= 0 ? previous.slice(0, index) : previous;
    });
    setComposerSeed({ text: message.content, nonce: Date.now() });
  }, []);

  const goBack = useCallback(() => {
    resetSession();
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  }, [navigate, resetSession]);

  const startNewConversation = useCallback(() => {
    resetSession();
    activeIdRef.current = null;
    setActiveConversationId(null);
    setMessages([]);
    setHistoryOpen(false);
  }, [resetSession]);

  const selectConversation = useCallback(
    (id: string) => {
      const conversation = conversations.find((entry) => entry.id === id);
      if (!conversation) return;
      resetSession();
      activeIdRef.current = conversation.id;
      setActiveConversationId(conversation.id);
      setMessages(conversation.messages);
      setHistoryOpen(false);
    },
    [conversations, resetSession]
  );

  const removeConversation = useCallback(
    (id: string) => {
      deleteChatConversation(userId, id);
      setConversations(loadChatConversations(userId));
      if (activeIdRef.current === id) {
        resetSession();
        activeIdRef.current = null;
        setActiveConversationId(null);
        setMessages([]);
      }
    },
    [resetSession, userId]
  );

  const openNavMenu = useCallback(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    setNavMenuOpen(true);
  }, []);

  const closeNavMenu = useCallback(() => {
    setNavMenuOpen(false);
  }, []);

  const handleRenamed = useCallback(
    (id: string, title: string) => {
      renameChatConversation(userId, id, title);
      setConversations((previous) =>
        previous.map((entry) => (entry.id === id ? { ...entry, title } : entry))
      );
    },
    [userId]
  );

  return (
    <>
      <AnalysisChat
        messages={messages}
        generating={generating}
        firstName={firstName}
        streamMessageId={streamMessageId}
        composerSeed={composerSeed}
        onSend={send}
        onStop={stop}
        onBack={goBack}
        onOpenHistory={() => setHistoryOpen(true)}
        onRegenerate={regenerate}
        onEditMessage={editMessage}
        onOpenNavMenu={openNavMenu}
        navMenuOpen={navMenuOpen}
      />
      <AppNavMenu open={navMenuOpen} onClose={closeNavMenu} onOpen={openNavMenu} />
      <ConversationHistoryPanel
        open={historyOpen}
        conversations={conversations}
        activeId={activeConversationId}
        userId={userId}
        onClose={() => setHistoryOpen(false)}
        onSelect={selectConversation}
        onNew={startNewConversation}
        onDelete={removeConversation}
        onRenamed={handleRenamed}
      />
    </>
  );
};
