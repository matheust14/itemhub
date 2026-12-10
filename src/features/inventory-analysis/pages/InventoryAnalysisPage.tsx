import React, { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "@/hooks/useAuth.js";

import { AnalysisChat, type AnalysisChatMessage } from "../components/AnalysisChat.js";
import { ConversationHistoryPanel } from "../components/ConversationHistoryPanel.js";
import {
  buildChatConversation,
  deleteChatConversation,
  loadChatConversations,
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
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState<StoredChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const activeIdRef = useRef<string | null>(null);
  const sendingRef = useRef(false);

  const userId = user?.uid;

  useEffect(() => {
    setConversations(loadChatConversations(userId));
    activeIdRef.current = null;
    setActiveConversationId(null);
    setMessages([]);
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

  const send = useCallback(
    async (text: string) => {
      const question = text.trim();
      if (!question || sendingRef.current) return;
      sendingRef.current = true;

      setMessages((previous) => [...previous, { id: newMessageId(), role: "user", content: question }]);
      setGenerating(true);

      const errorMessage: AnalysisChatMessage = {
        id: newMessageId(),
        role: "assistant",
        content: AI_ERROR_TEXT,
        error: true,
      };

      try {
        const history = messages
          .filter((message) => !message.error)
          .slice(-MAX_HISTORY_MESSAGES)
          .map((message) => ({ role: message.role, content: message.content }));
        const result = await sendInventoryChatMessage(question, history);
        setMessages((previous) => [
          ...previous,
          { id: newMessageId(), role: "assistant", content: result.reply },
        ]);
      } catch {
        setMessages((previous) => [...previous, errorMessage]);
      } finally {
        sendingRef.current = false;
        setGenerating(false);
      }
    },
    [messages]
  );

  const goBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/");
    }
  }, [navigate]);

  const startNewConversation = useCallback(() => {
    activeIdRef.current = null;
    setActiveConversationId(null);
    setMessages([]);
    setHistoryOpen(false);
  }, []);

  const selectConversation = useCallback((conversation: StoredChatConversation) => {
    activeIdRef.current = conversation.id;
    setActiveConversationId(conversation.id);
    setMessages(conversation.messages);
    setHistoryOpen(false);
  }, []);

  const removeConversation = useCallback(
    (id: string) => {
      deleteChatConversation(userId, id);
      setConversations(loadChatConversations(userId));
      if (activeIdRef.current === id) {
        activeIdRef.current = null;
        setActiveConversationId(null);
        setMessages([]);
      }
    },
    [userId]
  );

  return (
    <>
      <AnalysisChat
        messages={messages}
        generating={generating}
        firstName={firstName}
        onSend={(text) => void send(text)}
        onBack={goBack}
        onOpenHistory={() => setHistoryOpen(true)}
      />
      <ConversationHistoryPanel
        open={historyOpen}
        conversations={conversations}
        activeId={activeConversationId}
        onClose={() => setHistoryOpen(false)}
        onSelect={selectConversation}
        onNew={startNewConversation}
        onDelete={removeConversation}
      />
    </>
  );
};
