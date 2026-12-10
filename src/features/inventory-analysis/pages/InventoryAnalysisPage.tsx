import React, { useCallback, useRef, useState } from "react";

import { useAuth } from "@/hooks/useAuth.js";

import { AnalysisChat, type AnalysisChatMessage } from "../components/AnalysisChat.js";
import { sendInventoryChatMessage } from "../services/inventoryAnalysis.js";

const newMessageId = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const AI_ERROR_TEXT = "Não consegui responder agora. Tente novamente.";
const MAX_HISTORY_MESSAGES = 12;

export const InventoryAnalysisPage: React.FC = () => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<AnalysisChatMessage[]>([]);
  const [generating, setGenerating] = useState(false);
  const sendingRef = useRef(false);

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

  return (
    <AnalysisChat
      messages={messages}
      generating={generating}
      firstName={firstName}
      onSend={(text) => void send(text)}
    />
  );
};
