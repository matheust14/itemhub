import { ArrowLeft, History } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";

import { AI_CHAT_MODEL_LABEL } from "@/config.js";
import { Logo } from "@/shared/components/Logo.js";

import { ChatMarkdown } from "./ChatMarkdown.js";

export interface AnalysisChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Bolha de erro da IA (visual diferenciado, sem ação de repetição). */
  error?: boolean;
}

interface AnalysisChatProps {
  messages: AnalysisChatMessage[];
  generating: boolean;
  firstName: string;
  onSend: (text: string) => void;
  onBack: () => void;
  onOpenHistory: () => void;
}

const MAX_INPUT_HEIGHT = 140;

export const AnalysisChat: React.FC<AnalysisChatProps> = ({
  messages,
  generating,
  firstName,
  onSend,
  onBack,
  onOpenHistory,
}) => {
  const [draft, setDraft] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const isEmpty = messages.length === 0;

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const scrollToBottom = useCallback(() => {
    const container = scrollRef.current;
    if (!container) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    container.scrollTo({
      top: container.scrollHeight,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, generating, scrollToBottom]);

  const resizeTextarea = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, MAX_INPUT_HEIGHT)}px`;
  }, []);

  const handleDraftChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(event.target.value);
    resizeTextarea();
  };

  const submit = useCallback(() => {
    const text = draft.trim();
    if (!text || generating) return;
    onSend(text);
    setDraft("");
    requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (textarea) textarea.style.height = "";
    });
  }, [draft, generating, onSend]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submit();
  };

  return (
    <div className="ai-chat">
      <div className="ai-chat-topbar">
        <button type="button" className="ai-chat-icon-btn" onClick={onBack} aria-label="Voltar">
          <ArrowLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ai-chat-icon-btn"
          onClick={onOpenHistory}
          aria-label="Ver conversas anteriores"
        >
          <History size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="ai-chat-column">
        <div className="ai-chat-main">
          {isEmpty ? (
            <div className="ai-chat-empty">
              <img src="/icon.svg" alt="ItemHub" width={129} height={129} className="ai-chat-logo" />
              <h1 className="ai-chat-title">
                {firstName ? (
                  <>
                    Olá, <span className="ai-chat-title-name">{firstName}</span>
                  </>
                ) : (
                  "Olá"
                )}
              </h1>
              <p className="ai-chat-subtitle">Como posso ajudar?</p>
            </div>
          ) : (
            <div className="ai-chat-scroll" ref={scrollRef} aria-live="polite">
              <div className="ai-chat-list">
                {messages.map((message) => {
                  const isUser = message.role === "user";
                  return (
                    <div
                      key={message.id}
                      className={`ai-msg ${isUser ? "ai-msg-user" : "ai-msg-assistant"}${
                        message.error ? " ai-msg-error" : ""
                      }`}
                    >
                      {!isUser && <Logo className="ai-msg-logo" />}
                      <div className="ai-msg-bubble">
                        {isUser ? (
                          <p className="ai-msg-text">{message.content}</p>
                        ) : (
                          <ChatMarkdown className="ai-chat-md">{message.content}</ChatMarkdown>
                        )}
                      </div>
                    </div>
                  );
                })}

                {generating && (
                  <div className="ai-msg ai-msg-assistant">
                    <Logo className="ai-msg-logo" />
                    <div className="ai-msg-bubble ai-msg-typing" role="status" aria-label="IA digitando">
                      <span />
                      <span />
                      <span />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="ai-chat-footer">
          <form className="ai-chat-composer" onSubmit={handleSubmit}>
            <textarea
              ref={textareaRef}
              value={draft}
              onChange={handleDraftChange}
              onKeyDown={handleKeyDown}
              rows={1}
              placeholder="Pergunte alguma coisa..."
              aria-label="Mensagem para a IA"
              autoFocus
              className="ai-chat-input"
            />
            <button
              type="submit"
              className="ai-chat-send"
              aria-label="Enviar mensagem"
              disabled={!draft.trim() || generating}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 19V5" />
                <path d="M5 12l7-7 7 7" />
              </svg>
            </button>
          </form>
          <p className="ai-chat-model">{AI_CHAT_MODEL_LABEL}</p>
        </div>
      </div>
    </div>
  );
};
