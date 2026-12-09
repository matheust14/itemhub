import type { MultiFactorResolver } from "firebase/auth";
import { CheckCircle2 } from "lucide-react";
import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Logo } from "../components/Logo.js";
import { Button, Card, Input, ThemeToggle, useToast } from "../components/UI.js";
import {
  getAuthErrorMessage,
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  requestPasswordReset,
} from "../services/auth.js";
import { finishTotpSignIn, getTotpSignInResolver } from "../services/mfa.js";

const AuthShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <div className="auth-screen min-h-screen flex flex-col items-center justify-center bg-canvas px-4 py-10 relative">
    <div className="fixed top-4 right-4 z-20">
      <ThemeToggle compact />
    </div>

    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden"
      style={{
        backgroundImage: "radial-gradient(circle at 50% 0%, rgb(var(--ih-primary) / 0.08), transparent 55%)",
      }}
    />

    <Card className="w-full max-w-md p-6 sm:p-8 shadow-ih-lg relative z-10">
      <div className="text-center mb-7">
        <div className="flex justify-center mb-4">
          <div className="w-14 h-14 rounded-2xl bg-surface-muted border border-line flex items-center justify-center shadow-ih-xs">
            <Logo className="w-9 h-9" />
          </div>
        </div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          Item<span className="text-primary-text">Hub</span>
        </h1>
        <p className="text-xs text-ink-secondary mt-1.5">{subtitle}</p>
        <h2 className="sr-only">{title}</h2>
      </div>
      {children}
    </Card>
  </div>
);

function GoogleMark() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.33 0 3.357 2.72 1.486 6.678l3.78 3.087Z"
      />
      <path
        fill="#4285F4"
        d="M23.49 12.275c0-.818-.073-1.609-.21-2.373H12v4.491h6.445a5.509 5.509 0 0 1-2.39 3.614l3.714 2.877c2.173-2.005 3.431-4.955 3.431-8.609Z"
      />
      <path
        fill="#FBBC05"
        d="M5.266 14.235 1.486 17.32A11.947 11.947 0 0 0 12 24c3.086 0 5.823-1.023 7.845-2.773l-3.714-2.877a7.127 7.127 0 0 1-4.131 1.159c-3.13 0-5.836-2.136-6.734-5.274Z"
      />
      <path
        fill="#34A853"
        d="M1.486 6.678A11.954 11.954 0 0 0 0 12c0 1.9.445 3.705 1.236 5.32l4.03-3.085A7.05 7.05 0 0 1 4.91 12c0-1.023.218-2 .61-2.886L1.486 6.678Z"
      />
    </svg>
  );
}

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

export const Register: React.FC = () => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const { showToast } = useToast();

  const handleRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await registerWithEmail(name, email, password);
      setSuccess(true);
      showToast("Conta criada. Confirme o e-mail para entrar.", "success");
    } catch (authError) {
      const message = getAuthErrorMessage(authError);
      setError(message);
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Criar conta" subtitle="Cadastre-se para acessar o ItemHub">
      {error && (
        <div
          role="alert"
          className="p-3 bg-danger/10 border border-danger/25 rounded-xl text-danger text-xs mb-4 font-medium"
        >
          {error}
        </div>
      )}
      {success ? (
        <div className="space-y-4 text-center py-2">
          <div className="w-11 h-11 rounded-full bg-success/10 text-success mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <p className="text-sm text-ink leading-relaxed">
            Enviamos um link de confirmação para <strong>{email}</strong>. Confirme o endereço e depois faça
            login.
          </p>
          <Link to="/login" className="inline-block text-xs text-primary-text hover:underline font-semibold">
            Ir para o login →
          </Link>
        </div>
      ) : (
        <>
          <form onSubmit={handleRegister} className="space-y-4">
            <Input
              label="Nome completo"
              type="text"
              autoComplete="name"
              placeholder="Seu nome"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
            <Input
              label="E-mail"
              type="email"
              autoComplete="email"
              placeholder="nome@empresa.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <Input
              label="Senha"
              type="password"
              autoComplete="new-password"
              placeholder="12+ caracteres, maiúscula, minúscula e número"
              minLength={12}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
            <Button type="submit" variant="primary" size="lg" className="w-full" isLoading={loading}>
              Criar conta
            </Button>
          </form>
          <p className="text-center text-xs text-ink-secondary mt-6 pt-5 border-t border-line">
            Já possui conta?{" "}
            <Link to="/login" className="text-primary-text hover:underline font-semibold">
              Fazer login
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
};

export const ForgotPassword: React.FC = () => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { showToast } = useToast();

  const handleReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
      showToast("Se o e-mail estiver cadastrado, você receberá as instruções de recuperação.", "success");
    } catch (authError) {
      const message = getAuthErrorMessage(authError);
      setError(message);
      showToast(message, "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Recuperar senha" subtitle="Recupere o acesso à sua conta">
      <div className="text-center space-y-4">
        <h2 className="font-display text-base font-bold text-ink">Recuperação de senha</h2>
        <p className="text-xs text-ink-secondary leading-relaxed">
          Informe seu e-mail para receber um link seguro de redefinição.
        </p>
        {error && (
          <div
            role="alert"
            className="p-3 bg-danger/10 border border-danger/25 rounded-xl text-danger text-xs text-left font-medium"
          >
            {error}
          </div>
        )}
        {sent ? (
          <div className="rounded-xl border border-success/25 bg-success/10 p-4 text-xs text-success font-medium">
            Confira sua caixa de entrada e a pasta de spam.
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4 text-left">
            <Input
              label="E-mail"
              placeholder="nome@empresa.com"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
            <Button type="submit" size="lg" className="w-full" isLoading={loading}>
              Enviar link de recuperação
            </Button>
          </form>
        )}
        <p className="text-xs pt-2 border-t border-line">
          <Link to="/login" className="text-primary-text hover:underline font-medium">
            Voltar para o login
          </Link>
        </p>
      </div>
    </AuthShell>
  );
};
