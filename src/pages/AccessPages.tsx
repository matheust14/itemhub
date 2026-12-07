import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, Skeleton, useToast } from "../components/UI.js";
import { Logo } from "../components/Logo.js";
import { useAuth } from "../hooks/useAuth.js";
import { getAuthErrorMessage, logout, resendVerificationEmail } from "../services/auth.js";
import { requestAccess } from "../services/access.js";

const AccessShell: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="min-h-screen bg-[#050812] px-4 py-8 flex items-center justify-center">
    <Card className="w-full max-w-lg border-dark-700/80 p-6 sm:p-8">
      <div className="mb-6 flex items-center justify-center gap-3">
        <Logo className="h-10 w-10" />
        <h1 className="text-xl font-extrabold tracking-wider text-white">ITEM<span className="text-primary-500">HUB</span></h1>
      </div>
      <h2 className="mb-3 text-center text-lg font-bold text-white">{title}</h2>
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

  if (status === "CHECKING") return <AccessShell title="Verificando seu acesso"><Skeleton className="h-20 w-full" /></AccessShell>;

  return (
    <AccessShell title="Aguardando aprovação">
      <div className="space-y-5 text-center">
        <p className="text-sm leading-relaxed text-gray-300">
          Sua conta foi verificada. Um administrador precisa aprovar o acesso antes que você possa usar o ItemHub.
        </p>
        <div className="rounded-xl border border-primary-500/20 bg-primary-500/5 p-4 text-left">
          <p className="text-xs font-semibold text-primary-300">Solicitação enviada aos administradores</p>
          <p className="mt-1 text-xs text-gray-400">
            {requestedAt ? `Solicitada em ${formatDate(requestedAt)}.` : "A solicitação está sendo registrada."}
            {" "}O resultado aparecerá aqui no ItemHub; não enviamos e-mail sobre a aprovação. Se sair, entre novamente para consultar o status.
          </p>
        </div>
        {error && <p role="alert" className="text-left text-xs text-red-300">{error}</p>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button className="min-h-11 flex-1" isLoading={checking} onClick={() => void checkStatus()}>
            Verificar novamente
          </Button>
          <Button variant="secondary" className="min-h-11 flex-1" onClick={() => void signOut()}>
            Sair
          </Button>
        </div>
        <p className="text-[11px] text-gray-500">{user?.email}</p>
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
    <AccessShell title="Confirme seu e-mail">
      <div className="space-y-5 text-center">
        <p className="text-sm leading-relaxed text-gray-300">
          Confirme o endereço <strong className="text-white">{user?.email}</strong> pelo link enviado. Sua solicitação de acesso só será enviada depois da confirmação.
        </p>
        {message && <p className="text-xs text-green-300">{message}</p>}
        {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button className="min-h-11 flex-1" isLoading={busy} onClick={() => void checkVerified()}>Já confirmei</Button>
          <Button variant="secondary" className="min-h-11 flex-1" disabled={busy} onClick={() => void resend()}>Reenviar e-mail</Button>
        </div>
        <Button variant="ghost" className="min-h-11 w-full" disabled={busy} onClick={() => void signOut()}>Sair</Button>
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

  const requestAgain = async () => {
    if (!user) return;
    setBusy(true);
    setError("");
    try {
      await requestAccess(user);
      await refreshAccess();
      showToast("Nova solicitação enviada aos administradores.", "success");
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : "Não foi possível enviar uma nova solicitação.";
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
    <AccessShell title={blocked ? "Acesso bloqueado" : "Solicitação não aprovada"}>
      <div className="space-y-5 text-center">
        <p className="text-sm leading-relaxed text-gray-300">
          {blocked
            ? "O acesso desta conta foi bloqueado. Entre em contato com um administrador do ItemHub."
            : "Um administrador não aprovou sua solicitação de acesso."}
        </p>
        {!blocked && rejectionReason && (
          <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-left">
            <p className="text-xs font-semibold text-red-300">Motivo informado</p>
            <p className="mt-1 text-xs text-gray-300">{rejectionReason}</p>
          </div>
        )}
        {error && <p role="alert" className="text-left text-xs text-red-300">{error}</p>}
        <div className="flex flex-col gap-3 sm:flex-row">
          {!blocked && (
            <Button className="min-h-11 flex-1" isLoading={busy} onClick={() => void requestAgain()}>
              Solicitar novamente
            </Button>
          )}
          <Button variant="secondary" className="min-h-11 flex-1" onClick={() => void signOut()}>
            Sair
          </Button>
        </div>
        <p className="text-[11px] text-gray-500">{user?.email}</p>
      </div>
    </AccessShell>
  );
};
