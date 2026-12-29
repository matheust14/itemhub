import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowUp,
  Check,
  ChevronDown,
  Copy,
  History,
  Pencil,
  PieChart,
  Plus,
  RotateCcw,
  Scale,
  Square,
  ThumbsDown,
  ThumbsUp,
  XCircle,
} from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { AI_CHAT_MODEL_LABEL } from "@/config.js";
import { Logo } from "@/shared/components/Logo.js";

import { ChatMarkdown } from "./ChatMarkdown.js";

export interface AnalysisChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
}

export interface ComposerSeed {
  text: string;
  nonce: number;
}

interface AnalysisChatProps {
  messages: AnalysisChatMessage[];
  generating: boolean;
  firstName?: string;
  streamMessageId: string | null;
  composerSeed: ComposerSeed | null;
  onSend: (text: string) => void;
  onStop: () => void;
  onBack: () => void;
  onOpenHistory: () => void;
  onRegenerate: () => void;
  onEditMessage: (message: AnalysisChatMessage) => void;
}

const SUGGESTIONS: Array<{ text: string; icon: React.ReactNode; color: string }> = [
  {
    text: "O que está em falta no estoque?",
    icon: <XCircle size={18} strokeWidth={1.7} />,
    color: "#F87171",
  },
  {
    text: "Quais títulos estão quase esgotando?",
    icon: <Scale size={18} strokeWidth={1.7} />,
    color: "#FBBF24",
  },
  {
    text: "Resuma as movimentações recentes",
    icon: <ArrowLeftRight size={18} strokeWidth={1.7} />,
    color: "#7AA2FF",
  },
  {
    text: "Quais categorias concentram mais exemplares?",
    icon: <PieChart size={18} strokeWidth={1.7} />,
    color: "#4ADE80",
  },
];

const MAX_INPUT_HEIGHT = 192;

function displayName(name?: string): string {
  if (!name) return "";
  const first = name.trim().split(/\s+/)[0] ?? "";
  return first ? first.charAt(0).toUpperCase() + first.slice(1) : "";
}

export const AnalysisChat: React.FC<AnalysisChatProps> = ({
  messages,
  generating,
  firstName,
  streamMessageId,
  composerSeed,
  onSend,
  onStop,
  onBack,
  onOpenHistory,
  onRegenerate,
  onEditMessage,
}) => {
  const [draft, setDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedbacks, setFeedbacks] = useState<Record<string, "up" | "down">>({});
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [reveal, setReveal] = useState<{ id: string; text: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const chatRef = useRef<HTMLDivElement | null>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const prevMessageCountRef = useRef(messages.length);

  const isEmpty = messages.length === 0;
  const name = displayName(firstName);

  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === "assistant" && !messages[i].error) return messages[i].id;
    }
    return null;
  }, [messages]);

  const resizeTextarea = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_INPUT_HEIGHT)}px`;
  }, []);

  useEffect(() => {
    resizeTextarea();
  }, [draft, resizeTextarea]);

  useEffect(() => {
    if (composerSeed) {
      setDraft(composerSeed.text);
      window.requestAnimationFrame(() => {
        textareaRef.current?.focus();
        resizeTextarea();
      });
    }
  }, [composerSeed, resizeTextarea]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !stickToBottomRef.current) {
      prevMessageCountRef.current = messages.length;
      return;
    }
    if (messages.length > prevMessageCountRef.current) {
      window.requestAnimationFrame(() => {
        bottomAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
      });
    } else {
      el.scrollTop = el.scrollHeight;
    }
    prevMessageCountRef.current = messages.length;
  }, [messages.length, generating, reveal?.text.length]);

  // Teclado virtual: acompanha a altura visual do viewport para o composer
  // nunca ficar escondido atrás do teclado e re-ancora o fim da conversa.
  useEffect(() => {
    const chat = chatRef.current;
    const vv = window.visualViewport;
    if (!chat || !vv) return;
    const apply = () => {
      chat.style.setProperty("--ih-vv-height", `${vv.height}px`);
      if (stickToBottomRef.current) {
        const el = scrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      }
    };
    apply();
    vv.addEventListener("resize", apply);
    vv.addEventListener("scroll", apply);
    return () => {
      vv.removeEventListener("resize", apply);
      vv.removeEventListener("scroll", apply);
      chat.style.removeProperty("--ih-vv-height");
    };
  }, []);

  useEffect(() => {
    if (!streamMessageId) {
      setReveal(null);
      return;
    }
    const message = messages.find((entry) => entry.id === streamMessageId);
    if (!message || message.role !== "assistant") {
      setReveal(null);
      return;
    }
    const full = message.content;
    let shown = 0;
    const step = Math.max(3, Math.ceil(full.length / 140));
    const timer = window.setInterval(() => {
      shown = Math.min(full.length, shown + step);
      setReveal({ id: message.id, text: full.slice(0, shown) });
      if (shown >= full.length) window.clearInterval(timer);
    }, 20);
    return () => window.clearInterval(timer);
  }, [streamMessageId, messages]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = distanceFromBottom < 120;
    setShowScrollBottom(distanceFromBottom > 200);
  }, []);

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    stickToBottomRef.current = true;
    el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, []);

  const submit = useCallback(() => {
    const text = draft.trim();
    if (!text || generating) return;
    stickToBottomRef.current = true;
    setDraft("");
    onSend(text);
    window.requestAnimationFrame(() => textareaRef.current?.focus());
  }, [draft, generating, onSend]);

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        submit();
      }
    },
    [submit]
  );

  const copyText = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
    } catch {
      // clipboard indisponível
    }
  }, []);

  const toggleFeedback = useCallback((id: string, value: "up" | "down") => {
    setFeedbacks((current) => {
      const next = { ...current };
      if (next[id] === value) {
        delete next[id];
      } else {
        next[id] = value;
      }
      return next;
    });
  }, []);

  const fillSuggestion = useCallback(
    (text: string) => {
      setDraft(text);
      window.requestAnimationFrame(() => {
        textareaRef.current?.focus();
        resizeTextarea();
      });
    },
    [resizeTextarea]
  );

  const renderComposer = () => (
    <div className="ai-chat-composer">
      <textarea
        ref={textareaRef}
        className="ai-chat-input"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Pergunte alguma coisa..."
        aria-label="Mensagem para a IA"
        rows={1}
      />
      <div className="ai-chat-composer-bar">
        <button
          type="button"
          className="ai-chat-tool"
          disabled
          aria-label="Anexar arquivo"
          title="Anexos em breve"
        >
          <Plus size={18} aria-hidden="true" />
        </button>
        <div className="ai-chat-composer-right">
          <span className="ai-chat-model-select" title={`Modelo: ${AI_CHAT_MODEL_LABEL}`}>
            {AI_CHAT_MODEL_LABEL}
            <ChevronDown size={12} aria-hidden="true" />
          </span>
          <button
            type="button"
            className="ai-chat-send"
            onClick={generating ? onStop : submit}
            disabled={!generating && !draft.trim()}
            aria-label={generating ? "Parar geração" : "Enviar mensagem"}
          >
            {generating ? (
              <Square size={14} fill="currentColor" aria-hidden="true" />
            ) : (
              <ArrowUp size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );

  const renderActions = (
    message: AnalysisChatMessage,
    options: { canRegenerate: boolean; canEdit: boolean; canFeedback: boolean }
  ) => (
    <div className="ai-msg-actions">
      <button
        type="button"
        className="ai-msg-action"
        onClick={() => void copyText(message.id, message.content)}
        aria-label="Copiar mensagem"
        title="Copiar"
      >
        {copiedId === message.id ? (
          <Check size={15} aria-hidden="true" />
        ) : (
          <Copy size={15} aria-hidden="true" />
        )}
      </button>
      {options.canRegenerate && (
        <button
          type="button"
          className="ai-msg-action"
          onClick={onRegenerate}
          aria-label="Gerar novamente"
          title="Gerar novamente"
        >
          <RotateCcw size={15} aria-hidden="true" />
        </button>
      )}
      {options.canFeedback && (
        <>
          <button
            type="button"
            className={`ai-msg-action ${feedbacks[message.id] === "up" ? "ai-msg-action--active" : ""}`}
            onClick={() => toggleFeedback(message.id, "up")}
            aria-label="Curtir resposta"
            aria-pressed={feedbacks[message.id] === "up"}
            title="Curtir"
          >
            <ThumbsUp size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`ai-msg-action ${feedbacks[message.id] === "down" ? "ai-msg-action--active" : ""}`}
            onClick={() => toggleFeedback(message.id, "down")}
            aria-label="Não curtir resposta"
            aria-pressed={feedbacks[message.id] === "down"}
            title="Não curtir"
          >
            <ThumbsDown size={15} aria-hidden="true" />
          </button>
        </>
      )}
      {options.canEdit && (
        <button
          type="button"
          className="ai-msg-action"
          onClick={() => onEditMessage(message)}
          aria-label="Editar mensagem"
          title="Editar"
        >
          <Pencil size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );

  return (
    <div className="ai-chat" ref={chatRef}>
      <div className="ai-chat-topbar">
        <div className="ai-chat-topbar-side">
          <button
            type="button"
            className="ai-chat-icon-btn"
            onClick={onBack}
            aria-label="Voltar"
            title="Voltar"
          >
            <ArrowLeft size={18} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          className="ai-chat-icon-btn"
          onClick={onOpenHistory}
          aria-label="Conversas anteriores"
          title="Conversas anteriores"
        >
          <History size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="ai-chat-column">
        <main className="ai-chat-main">
          {isEmpty ? (
            <div className="ai-chat-hero">
              <Logo className="ai-chat-hero-logo" />
              <h1 className="ai-chat-hero-title">
                {name ? (
                  <>
                    Olá, <span className="ai-chat-hero-name">{name}</span>
                  </>
                ) : (
                  "Olá"
                )}
              </h1>
              <p className="ai-chat-hero-sub">Como posso ajudar?</p>
              {renderComposer()}
              <div className="ai-chat-chips">
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion.text}
                    type="button"
                    className="ai-chat-chip"
                    onClick={() => fillSuggestion(suggestion.text)}
                  >
                    <span style={{ color: suggestion.color, display: "inline-flex" }} aria-hidden="true">
                      {suggestion.icon}
                    </span>
                    {suggestion.text}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="ai-chat-scroll" ref={scrollRef} onScroll={handleScroll} aria-live="polite">
                <div className="ai-chat-list">
                  {messages.map((message) => {
                    if (message.role === "user") {
                      return (
                        <div className="ai-msg ai-msg-user" key={message.id}>
                          <div className="ai-msg-body">
                            <div className="ai-msg-bubble">
                              <p className="ai-msg-text">{message.content}</p>
                            </div>
                            {renderActions(message, {
                              canRegenerate: false,
                              canEdit: true,
                              canFeedback: false,
                            })}
                          </div>
                        </div>
                      );
                    }

                    const streaming = message.id === streamMessageId;
                    const shownText = streaming && reveal?.id === message.id ? reveal.text : message.content;
                    const revealing =
                      streaming && reveal?.id === message.id && reveal.text.length < message.content.length;

                    return (
                      <div
                        className={`ai-msg ai-msg-assistant ${message.error ? "ai-msg-error" : ""}`}
                        key={message.id}
                      >
                        <Logo className="ai-msg-logo" />
                        <div className="ai-msg-body">
                          {message.error ? (
                            <p className="ai-msg-error-text">{message.content}</p>
                          ) : (
                            <ChatMarkdown
                              className="ai-chat-md"
                              suffix={revealing ? <span className="ai-caret" aria-hidden="true" /> : null}
                            >
                              {shownText}
                            </ChatMarkdown>
                          )}
                          {renderActions(message, {
                            canRegenerate: !message.error && message.id === lastAssistantId,
                            canEdit: false,
                            canFeedback: !message.error,
                          })}
                        </div>
                      </div>
                    );
                  })}
                  {generating && (
                    <div className="ai-msg ai-msg-assistant">
                      <Logo className="ai-msg-logo" />
                      <div className="ai-msg-body">
                        <div className="ai-msg-thinking">
                          <span>Pensando…</span>
                          <span className="ai-msg-thinking-dots" aria-hidden="true">
                            <span />
                            <span />
                            <span />
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                  <div ref={bottomAnchorRef} className="ai-chat-bottom-anchor" aria-hidden="true" />
                </div>
              </div>
              {showScrollBottom && (
                <button
                  type="button"
                  className="ai-scroll-bottom"
                  onClick={scrollToBottom}
                  aria-label="Ir para o final"
                  title="Ir para o final"
                >
                  <ChevronDown size={18} aria-hidden="true" />
                </button>
              )}
            </>
          )}
        </main>

        <footer className="ai-chat-footer">
          {!isEmpty && renderComposer()}
          <p className="ai-chat-disclaimer">A IA pode cometer erros. Verifique informações importantes.</p>
        </footer>
      </div>
    </div>
  );
};
