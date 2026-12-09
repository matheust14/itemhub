import type { MultiFactorResolver } from "firebase/auth";
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { getAuthErrorMessage, loginWithEmail, loginWithGoogle } from "@/services/auth.js";
import { finishTotpSignIn, getTotpSignInResolver } from "@/services/mfa.js";
import { Button, Input, useToast } from "@/shared/components";

import { AuthShell, GoogleMark } from "./AuthShared.js";

export const Login: React.FC = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [mfaResolver, setMfaResolver] = useState<MultiFactorResolver | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const navigate = useNavigate();
  const { showToast } = useToast();

  const completeLogin = async (action: () => Promise<unknown>) => {
    setLoading(true);
    setError("");
    try {
      await action();
      showToast("Login confirmado. Verificando seu acesso...", "info");
      navigate("/", { replace: true });
    } catch (authError) {
      const resolver = getTotpSignInResolver(authError);
      if (resolver) {
        setMfaResolver(resolver);
        setError("");
        return;
      }
      const message = getAuthErrorMessage(authError);
      setError(message);
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (event: React.FormEvent) => {
    event.preventDefault();
    void completeLogin(() => loginWithEmail(email, password));
  };

  const handleMfaSignIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!mfaResolver) return;
    setLoading(true);
    setError("");
    try {
      await finishTotpSignIn(mfaResolver, mfaCode);
      showToast("Segundo fator confirmado. Verificando seu acesso...", "info");
      navigate("/", { replace: true });
    } catch (authError) {
      const message = getAuthErrorMessage(authError);
      setError(message);
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Entrar" subtitle="Gestão de Publicações & Literatura Teocrática">
      {error && (
        <div
          role="alert"
          className="p-3 bg-danger/10 border border-danger/25 rounded-xl text-danger text-xs mb-4 font-medium"
        >
          {error}
        </div>
      )}
      {mfaResolver ? (
        <form onSubmit={handleMfaSignIn} className="space-y-4">
          <p className="text-sm text-ink-secondary">
            Digite o código atual do aplicativo autenticador para concluir o login.
          </p>
          <Input
            label="Código de seis dígitos"
            inputMode="numeric"
            autoComplete="one-time-code"
            value={mfaCode}
            onChange={(event) => setMfaCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
            required
          />
          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full"
            isLoading={loading}
            disabled={mfaCode.length !== 6}
          >
            Confirmar segundo fator
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={loading}
            onClick={() => setMfaResolver(null)}
          >
            Voltar ao login
          </Button>
        </form>
      ) : (
        <form onSubmit={handleLogin} className="space-y-4">
          <Input
            label="E-mail de acesso"
            type="email"
            autoComplete="email"
            placeholder="nome@empresa.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Input
            label="Senha de acesso"
            type="password"
            autoComplete="current-password"
            placeholder="Sua senha"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <div className="text-right">
            <Link to="/forgot-password" className="text-xs font-medium text-primary-text hover:underline">
              Esqueceu a senha?
            </Link>
          </div>
          <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={loading}>
            Entrar no sistema
          </Button>
        </form>
      )}

      {!mfaResolver && (
        <div className="relative flex py-5 items-center">
          <div className="flex-grow border-t border-line" />
          <span className="flex-shrink mx-3 text-ink-muted text-[11px] uppercase tracking-wider font-medium">
            Ou conecte com
          </span>
          <div className="flex-grow border-t border-line" />
        </div>
      )}

      {!mfaResolver && (
        <button
          type="button"
          onClick={() => void completeLogin(loginWithGoogle)}
          disabled={loading}
          className="w-full min-h-[44px] flex items-center justify-center gap-3 bg-surface-muted hover:bg-surface-subtle text-ink font-medium py-2.5 px-4 rounded-xl motion-fast border border-line hover:border-line-strong text-sm disabled:opacity-50"
        >
          <GoogleMark />
          Continuar com o Google
        </button>
      )}

      {!mfaResolver && (
        <p className="text-center text-xs text-ink-secondary mt-6 pt-5 border-t border-line">
          Não possui conta?{" "}
          <Link to="/register" className="text-primary-text hover:underline font-semibold">
            Criar conta
          </Link>
        </p>
      )}
    </AuthShell>
  );
};
