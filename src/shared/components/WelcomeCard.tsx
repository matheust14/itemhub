import { CheckCircle2 } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "./forms.js";
import { Modal } from "./modal.js";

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
  const [progress, setProgress] = useState(0);
  const startedAt = useRef(0);
  const elapsedBeforePause = useRef(0);
  const rafId = useRef(0);
  const pausedRef = useRef(false);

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
    startedAt.current = performance.now();
    elapsedBeforePause.current = 0;
    pausedRef.current = false;
    setProgress(0);
    startTicker();
    return () => cancelAnimationFrame(rafId.current);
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
    <Modal
      isOpen={open}
      onClose={close}
      title={greeting}
      description="Login confirmado com sucesso."
      icon={CheckCircle2}
      tone="success"
      layout="confirm"
      onPanelMouseEnter={handlePause}
      onPanelMouseLeave={handleResume}
      footer={
        <div className="space-y-3">
          <div className="h-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
            <div
              className="h-full bg-primary transition-[width] duration-75 ease-linear"
              style={{ width: `${(1 - progress) * 100}%` }}
            />
          </div>
          <Button variant="primary" size="xl" className="w-full" onClick={close}>
            Continuar
          </Button>
        </div>
      }
    >
      {null}
    </Modal>
  );
};
