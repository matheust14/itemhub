import { Clock, MailCheck, ShieldAlert } from "lucide-react";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { useAuth } from "@/hooks/useAuth.js";
import { requestAccess } from "@/services/access.js";
import { getAuthErrorMessage, logout, resendVerificationEmail } from "@/services/auth.js";
import { Button, Card, Skeleton, ThemeToggle, useToast } from "@/shared/components";
import { Logo } from "@/shared/components/Logo.tsx";

const AccessShell: React.FC<{
  title: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}> = ({ title, badge, children }) => (
  <div className="min-h-screen bg-canvas px-4 py-10 flex items-center justify-center relative">
    <div className="fixed top-4 right-4 z-20">
      <ThemeToggle compact />
    </div>
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0"
      style={{
        backgroundImage: "radial-gradient(circle at 50% 0%, rgb(var(--ih-primary) / 0.08), transparent 55%)",
      }}
    />
    <Card className="w-full max-w-lg p-6 sm:p-8 shadow-ih-lg relative z-10">
      <div className="mb-6 flex items-center justify-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-surface-muted border border-line flex items-center justify-center">
          <Logo className="h-6 w-6" />
        </div>
        <h1 className="font-display text-xl font-bold tracking-tight text-ink">
          Item<span className="text-primary-text">Hub</span>
        </h1>
      </div>
      {badge && <div className="flex justify-center mb-3">{badge}</div>}
      <h2 className="mb-3 text-center font-display text-lg font-bold text-ink">{title}</h2>
      {children}
    </Card>
  </div>
);

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "aguardando confirmação do registro" : date.toLocaleString("pt-BR");
}

export const PendingAccess: React.FC = () => {
  const { user, requestedAt, refreshAccess, status } = useAuth();
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { showToast } = useToast();

  const checkStatus = async () => {
    setChecking(true);
    setError("");
    try {
      await refreshAccess();
      showToast("Status da solicitação atualizado.", "info");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Não foi possível verificar o status.";
      setError(message);
      showToast(message, "error");
    } finally {
      setChecking(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  if (status === "CHECKING") {
    return (
      <AccessShell title="Verificando seu acesso">
        <Skeleton className="h-24 w-full rounded-xl" />
      </AccessShell>
    );
  }

  return (
    <AccessShell
      title={status === "ERROR" ? "Não foi possível verificar o acesso" : "Aguardando aprovação"}
      badge={
        status === "ERROR" ? undefined : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/25 bg-warning/10 px-3 py-1 text-xs font-medium text-warning">
            <Clock className="w-3.5 h-3.5" /> Em análise
          </span>
        )
      }
    >
      <div className="space-y-5 text-center">
        <p className="text-sm leading-relaxed text-ink-secondary">
          {status === "ERROR"
            ? "O ItemHub não conseguiu confirmar o estado da sua conta. Verifique a conexão e tente novamente."
            : "Sua conta foi verificada. Um administrador precisa aprovar o acesso antes que você possa usar o ItemHub."}
        </p>
        {status !== "ERROR" && (
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-left">
            <p className="text-xs font-semibold text-primary-text">Solicitação enviada aos administradores</p>
            <p className="mt-1 text-xs text-ink-secondary leading-relaxed">
              {requestedAt
                ? `Solicitada em ${formatDate(requestedAt)}.`
                : "A solicitação está sendo registrada."}{" "}
              O resultado aparecerá aqui no ItemHub; não enviamos e-mail sobre a aprovação. Se sair, entre
              novamente para consultar o status.
            </p>
          </div>
        )}
        {error && (
          <p role="alert" className="text-left text-xs text-danger font-medium">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button className="min-h-11 flex-1" isLoading={checking} onClick={() => void checkStatus()}>
            Verificar novamente
          </Button>
          <Button variant="secondary" className="min-h-11 flex-1" onClick={() => void signOut()}>
            Sair
          </Button>
        </div>
        <p className="text-xs text-ink-muted">{user?.email}</p>
      </div>
    </AccessShell>
  );
};

export const VerifyEmail: React.FC = () => {
  const { user, refreshAccess } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const resend = async () => {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      await resendVerificationEmail(user);
      setMessage("Enviamos um novo link de confirmação. Confira também a pasta de spam.");
    } catch (reason) {
      setError(getAuthErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const checkVerified = async () => {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      await user.reload();
      if (!user.emailVerified) throw new Error("O e-mail ainda não foi confirmado.");
      await user.getIdToken(true);
      await refreshAccess();
      navigate("/", { replace: true });
    } catch (reason) {
      setError(getAuthErrorMessage(reason));
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <AccessShell
      title="Confirme seu e-mail"
      badge={
        <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-xs font-medium text-primary-text">
          <MailCheck className="w-3.5 h-3.5" /> Verificação necessária
        </span>
      }
    >
      <div className="space-y-5 text-center">
        <p className="text-sm leading-relaxed text-ink-secondary">
          Confirme o endereço <strong className="text-ink">{user?.email}</strong> pelo link enviado. Sua
          solicitação de acesso só será enviada depois da confirmação.
        </p>
        {message && (
          <p className="rounded-xl border border-success/25 bg-success/10 p-3 text-xs font-medium text-success">
            {message}
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded-xl border border-danger/25 bg-danger/10 p-3 text-xs font-medium text-danger"
          >
            {error}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button className="min-h-11 flex-1" isLoading={busy} onClick={() => void checkVerified()}>
            Já confirmei
          </Button>
          <Button
            variant="secondary"
            className="min-h-11 flex-1"
            disabled={busy}
            onClick={() => void resend()}
          >
            Reenviar e-mail
          </Button>
        </div>
        <Button variant="ghost" className="min-h-11 w-full" disabled={busy} onClick={() => void signOut()}>
          Sair
        </Button>
      </div>
    </AccessShell>
  );
};

export const AccessDenied: React.FC = () => {
  const { user, status, rejectionReason, refreshAccess } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { showToast } = useToast();
  const blocked = status === "BLOCKED";
  const removed = status === "REMOVED";

  const requestAgain = async () => {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      const requestResult = await requestAccess(user);
      await refreshAccess(false);
      if (requestResult.notificationWarning) {
        showToast(requestResult.notificationWarning, "warning");
      } else {
        showToast("Nova solicitação enviada aos administradores.", "success");
      }
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : "Não foi possível enviar uma nova solicitação.";
      setError(message);
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <AccessShell
      title={removed ? "Acesso removido" : blocked ? "Acesso bloqueado" : "Solicitação não aprovada"}
      badge={
        <span className="inline-flex items-center gap-1.5 rounded-full border border-danger/25 bg-danger/10 px-3 py-1 text-xs font-medium text-danger">
          <ShieldAlert className="w-3.5 h-3.5" />{" "}
          {removed ? "Acesso removido" : blocked ? "Conta bloqueada" : "Acesso recusado"}
        </span>
      }
    >
      <div className="space-y-5 text-center">
        <p className="text-sm leading-relaxed text-ink-secondary">
          {removed
            ? "O acesso desta conta foi removido. Entre em contato com um administrador do ItemHub."
            : blocked
              ? "O acesso desta conta foi bloqueado. Entre em contato com um administrador do ItemHub."
              : "Um administrador não aprovou sua solicitação de acesso."}
        </p>
        {!blocked && !removed && rejectionReason && (
          <div className="rounded-xl border border-danger/25 bg-danger/5 p-4 text-left">
            <p className="text-xs font-semibold text-danger">Motivo informado</p>
            <p className="mt-1 text-xs text-ink-secondary leading-relaxed">{rejectionReason}</p>
          </div>
        )}
        {error && (
          <p role="alert" className="text-left text-xs text-danger font-medium">
            {error}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:flex-row">
          {!blocked && !removed && (
            <Button className="min-h-11 flex-1" isLoading={busy} onClick={() => void requestAgain()}>
              Solicitar novamente
            </Button>
          )}
          <Button variant="secondary" className="min-h-11 flex-1" onClick={() => void signOut()}>
            Sair
          </Button>
        </div>
        <p className="text-xs text-ink-muted">{user?.email}</p>
      </div>
    </AccessShell>
  );
};
