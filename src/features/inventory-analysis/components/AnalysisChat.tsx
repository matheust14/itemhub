import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Bot,
  Check,
  Copy,
  RotateCcw,
  SendHorizonal,
  Sparkles,
  Trash2,
  User,
  Wifi,
} from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";

import { Button, Card, useToast } from "@/shared/components";

import { SUGGESTED_QUESTIONS } from "./AnalysisContextPanel.js";
import { ChatMarkdown } from "./ChatMarkdown.js";

export interface AnalysisChatMessage {
  id: string;
  role: "user" | "assistant";
  /** Markdown no caso de respostas do assistente. */
  content: string;
  createdAt: Date;
  /** Rótulo do modelo que gerou a resposta (apenas assistente). */
  modelLabel?: string;
}

interface AnalysisChatProps {
  messages: AnalysisChatMessage[];
  generating: boolean;
  error: string;
  modelLabel: string;
  onSend: (text: string) => void;
  onRetry: () => void;
  onClear: () => void;
}

const formatTime = (date: Date) =>
  date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

const TypingIndicator: React.FC = () => (
  <div className="flex items-center gap-1.5 px-1 py-2" aria-label="Analisando">
    {[0, 150, 300].map((delay) => (
      <span
        key={delay}
        className="h-2 w-2 animate-bounce rounded-full bg-primary-text"
        style={{ animationDelay: `${delay}ms` }}
      />
    ))}
  </div>
);

export const AnalysisChat: React.FC<AnalysisChatProps> = ({
  messages,
  generating,
  error,
  modelLabel,
  onSend,
  onRetry,
  onClear,
}) => {
  const [draft, setDraft] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const { showToast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const scrollToBottom = useCallback(() => {
    const container = scrollRef.current;
    if (container) container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, generating, scrollToBottom]);

  const resizeTextarea = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  }, []);

  const handleDraftChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setDraft(event.target.value);
    resizeTextarea();
  };

  const submit = () => {
    const text = draft.trim();
    if (!text || generating) return;
    onSend(text);
    setDraft("");
    requestAnimationFrame(() => {
      if (textareaRef.current) textareaRef.current.style.height = "auto";
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const copyMessage = async (message: AnalysisChatMessage) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      showToast("Não foi possível copiar a mensagem.", "error");
    }
  };

  const isEmpty = messages.length === 0;

  return (
    <Card className="flex h-full min-h-[480px] flex-col overflow-hidden p-0">
      {/* Cabeçalho do chat */}
      <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent text-white">
          <Bot className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-ink">Análise Inteligente</h2>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
              <Sparkles className="h-3 w-3 text-primary-text" aria-hidden="true" />
              {modelLabel}
            </span>
          </div>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-muted">
            <span
              className={`h-1.5 w-1.5 rounded-full ${generating ? "bg-warning" : "bg-success"}`}
              aria-hidden="true"
            />
            {generating ? "Analisando…" : "Online"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClear}
          disabled={isEmpty || generating}
          aria-label="Limpar conversa"
          title="Limpar conversa"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Mensagens */}
      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5" aria-live="polite">
        {isEmpty && !generating && (
          <div className="flex h-full flex-col items-center justify-center py-10 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
              <Sparkles className="h-7 w-7 text-primary-text" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-base font-semibold text-ink">Como posso ajudar com seu estoque?</h3>
            <p className="mt-2 max-w-sm text-sm text-ink-muted">
              Envie uma pergunta ou escolha uma sugestão. A análise usa os dados atuais das suas
              publicações como contexto.
            </p>
            <div className="mt-5 flex max-w-md flex-wrap justify-center gap-2">
              {SUGGESTED_QUESTIONS.map((question) => (
                <button
                  key={question}
                  type="button"
                  onClick={() => onSend(question)}
                  className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-secondary motion-fast hover:border-primary/40 hover:text-primary-text"
                >
                  {question}
                </button>
              ))}
            </div>
          </div>
        )}

        <AnimatePresence initial={false}>
          {messages.map((message) => {
            const isUser = message.role === "user";
            return (
              <motion.div
                key={message.id}
                initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
                className={`flex items-start gap-2.5 ${isUser ? "flex-row-reverse" : ""}`}
              >
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isUser
                      ? "bg-primary text-white"
                      : "bg-surface-muted text-primary-text border border-line"
                  }`}
                  aria-hidden="true"
                >
                  {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                </div>
                <div className={`flex min-w-0 max-w-[85%] flex-col ${isUser ? "items-end" : "items-start"}`}>
                  <div
                    className={`rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-ih-xs ${
                      isUser
                        ? "rounded-tr-sm bg-primary text-white"
                        : "rounded-tl-sm border border-line bg-surface-muted/60 text-ink"
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-wrap">{message.content}</p>
                    ) : (
                      <ChatMarkdown>{message.content}</ChatMarkdown>
                    )}
                  </div>
                  <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-ink-muted">
                    <span>{formatTime(message.createdAt)}</span>
                    {!isUser && message.modelLabel && <span>· {message.modelLabel}</span>}
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => void copyMessage(message)}
                        aria-label="Copiar resposta"
                        title="Copiar resposta"
                        className="inline-flex items-center gap-1 rounded-md px-1 py-0.5 motion-fast hover:text-ink"
                      >
                        {copiedId === message.id ? (
                          <Check className="h-3 w-3 text-success" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3 w-3" aria-hidden="true" />
                        )}
                        {copiedId === message.id ? "Copiado" : "Copiar"}
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>

        {generating && (
          <motion.div
            initial={prefersReducedMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-start gap-2.5"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-muted text-primary-text">
              <Bot className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="rounded-2xl rounded-tl-sm border border-line bg-surface-muted/60 px-4 py-3">
              <TypingIndicator />
            </div>
          </motion.div>
        )}

        {error && !generating && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/10 p-4"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-danger">Não foi possível gerar a análise</p>
                <p className="mt-1 text-sm text-danger/90">{error}</p>
                <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
                  <RotateCcw className="mr-2 h-3.5 w-3.5" aria-hidden="true" />
                  Tentar novamente
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Composer */}
      <div className="border-t border-line p-3 sm:p-4">
        <div className="flex items-end gap-2">
          <label htmlFor="analysis-chat-input" className="sr-only">
            Pergunte sobre o estoque
          </label>
          <textarea
            id="analysis-chat-input"
            ref={textareaRef}
            value={draft}
            onChange={handleDraftChange}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Pergunte sobre o estoque…"
            disabled={generating}
            className="max-h-40 flex-1 resize-none rounded-lg border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-primary/50 focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:opacity-60"
          />
          <Button
            onClick={submit}
            disabled={!draft.trim() || generating}
            aria-label="Enviar pergunta"
            className="h-10 w-10 shrink-0 p-0"
          >
            <SendHorizonal className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-ink-muted">
          <Wifi className="h-3 w-3" aria-hidden="true" />
          Enter envia · Shift+Enter quebra linha · {modelLabel}
        </p>
      </div>
    </Card>
  );
};
