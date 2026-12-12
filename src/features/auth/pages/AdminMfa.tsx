import { signOut } from "firebase/auth";
import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { auth } from "@/core/firebase";
import { beginTotpEnrollment, finishTotpEnrollment, type TotpEnrollment } from "@/services/mfa.js";
import { Button, Card, Input, useToast } from "@/shared/components";

export const AdminMfa: React.FC = () => {
  const [enrollment, setEnrollment] = useState<TotpEnrollment | null>(null);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const user = auth.currentUser;

  const startEnrollment = async () => {
    if (!user) return;
    setLoading(true);
    try {
      setEnrollment(await beginTotpEnrollment(user));
    } catch {
      showToast("Não foi possível iniciar a configuração do autenticador. Tente novamente.", "error");
    } finally {
      setLoading(false);
    }
  };

  const confirmEnrollment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user || !enrollment) return;
    setLoading(true);
    try {
      await finishTotpEnrollment(user, enrollment.secret, code);
      setCompleted(true);
      showToast("Autenticação TOTP configurada. Entre novamente para confirmar o segundo fator.", "success");
    } catch {
      showToast("Não foi possível validar o código. Confira o horário e tente novamente.", "error");
    } finally {
      setLoading(false);
    }
  };

  const signOutAndContinue = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      navigate("/login", { replace: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-screen min-h-dvh bg-canvas px-4 py-10">
      <Card className="mx-auto max-w-xl space-y-5 p-6 sm:p-8">
        <div>
          <h1 className="font-display text-xl font-bold text-ink">Proteja sua conta de administrador</h1>
          <p className="mt-2 text-sm text-ink-secondary">
            Configure um aplicativo autenticador TOTP. O acesso administrativo só será liberado após entrar
            novamente com o código.
          </p>
        </div>
        {!enrollment && !completed && (
          <Button variant="primary" isLoading={loading} onClick={() => void startEnrollment()}>
            Configurar autenticador
          </Button>
        )}
        {enrollment && !completed && (
          <form onSubmit={confirmEnrollment} className="space-y-4">
            <p className="text-sm text-ink-secondary">
              Adicione a chave abaixo no autenticador. Se o aplicativo aceitar URI otpauth, copie o endereço
              completo.
            </p>
            <div className="space-y-2 rounded-xl border border-line bg-surface-muted p-3 text-xs">
              <p className="font-semibold text-ink">Chave de configuração</p>
              <code className="block break-all select-all text-ink-secondary">
                {enrollment.secret.secretKey}
              </code>
              <p className="font-semibold text-ink">URI do autenticador</p>
              <code className="block break-all select-all text-ink-secondary">
                {enrollment.authenticatorUri}
              </code>
            </div>
            <Input
              label="Código de seis dígitos"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
              required
            />
            <Button type="submit" variant="primary" isLoading={loading} disabled={code.length !== 6}>
              Confirmar configuração
            </Button>
          </form>
        )}
        {completed && (
          <div className="space-y-4">
            <p className="text-sm text-ink-secondary">
              O Firebase não fornece códigos de recuperação para o fator TOTP. Guarde o autenticador e seus
              meios oficiais de recuperação em local seguro.
            </p>
            <Button variant="primary" isLoading={loading} onClick={() => void signOutAndContinue()}>
              Sair e entrar com TOTP
            </Button>
          </div>
        )}
        {!completed && enrollment && (
          <Button variant="secondary" disabled={loading} onClick={() => void signOutAndContinue()}>
            Sair e voltar depois
          </Button>
        )}
      </Card>
    </main>
  );
};
