import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "./forms.js";

export const WELCOME_PENDING_KEY = "itemhub-welcome-pending";
const AUTO_CLOSE_MS = 3500;

export function markWelcomePending(): void {
  try {
    window.sessionStorage.setItem(WELCOME_PENDING_KEY, "1");
  } catch {
    // sessionStorage indisponível: o card simplesmente não será exibido.
  }
}

export function consumeWelcomePending(): boolean {
  try {
    const pending = window.sessionStorage.getItem(WELCOME_PENDING_KEY) === "1";
    if (pending) window.sessionStorage.removeItem(WELCOME_PENDING_KEY);
    return pending;
  } catch {
    return false;
  }
}

export function clearWelcomePending(): void {
  try {
    window.sessionStorage.removeItem(WELCOME_PENDING_KEY);
  } catch {
    // ignore
  }
}

interface WelcomeCardProps {
  open: boolean;
  /** Primeiro nome do usuário (ou parte local do e-mail). Vazio gera "Bem-vindo(a)!". */
  name?: string;
  onClose: () => void;
}

export const WelcomeCard: React.FC<WelcomeCardProps> = ({ open, name, onClose }) => {
  const reducedMotion = useReducedMotion();
  const [progress, setProgress] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const startedAt = useRef(0);
  const elapsedBeforePause = useRef(0);
  const rafId = useRef(0);
  const pausedRef = useRef(false);

  const titleId = "welcome-card-title";
  const descId = "welcome-card-desc";

  const close = useCallback(() => {
    setProgress(0);
    onClose();
  }, [onClose]);

  const startTicker = useCallback(() => {
    const tick = (now: number) => {
      if (pausedRef.current) return;
      const elapsed = elapsedBeforePause.current + (now - startedAt.current);
      const ratio = Math.min(elapsed / AUTO_CLOSE_MS, 1);
      setProgress(ratio);
      if (ratio >= 1) {
        onClose();
        return;
      }
      rafId.current = requestAnimationFrame(tick);
    };
    rafId.current = requestAnimationFrame(tick);
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    startedAt.current = performance.now();
    elapsedBeforePause.current = 0;
    pausedRef.current = false;
    setProgress(0);
    startTicker();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener("keydown", handleKeyDown, true);
    return () => {
      cancelAnimationFrame(rafId.current);
      document.removeEventListener("keydown", handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previouslyFocused.current?.focus?.();
      previouslyFocused.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, startTicker]);

  const handlePause = () => {
    if (pausedRef.current) return;
    pausedRef.current = true;
    elapsedBeforePause.current += performance.now() - startedAt.current;
    cancelAnimationFrame(rafId.current);
  };

  const handleResume = () => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    startedAt.current = performance.now();
    startTicker();
  };

  const displayName = name?.trim();
  const greeting = displayName ? `Bem-vindo(a), ${displayName}!` : "Bem-vindo(a)!";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.2 }}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4"
          role="presentation"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.2 }}
            onClick={close}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <motion.div
            ref={cardRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={descId}
            onMouseEnter={handlePause}
            onMouseLeave={handleResume}
            initial={reducedMotion ? false : { opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: reducedMotion ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-sm rounded-2xl border border-line bg-surface p-6 text-center shadow-ih-lg"
          >
            <motion.div
              initial={reducedMotion ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{
                delay: reducedMotion ? 0 : 0.12,
                type: "spring",
                stiffness: 320,
                damping: 22,
              }}
              className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-success-solid text-white shadow-ih-sm ring-1 ring-black/5"
            >
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            </motion.div>

            <h2 id={titleId} className="font-display text-lg font-bold text-ink">
              {greeting}
            </h2>
            <p id={descId} className="mt-1.5 text-sm text-ink-secondary">
              Login confirmado com sucesso.
            </p>

            <div className="mt-5">
              <Button variant="primary" size="md" className="w-full" onClick={close} autoFocus>
                Continuar
              </Button>
            </div>

            <div
              className="absolute inset-x-0 bottom-0 h-1 overflow-hidden rounded-b-2xl bg-surface-muted"
              aria-hidden="true"
            >
              <div
                className="h-full bg-primary transition-[width] duration-75 ease-linear"
                style={{ width: `${(1 - progress) * 100}%` }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
