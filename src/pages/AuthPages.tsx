import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, Card, Input, useToast } from "../components/UI.js";
import { Logo } from "../components/Logo.js";
import {
  getAuthErrorMessage,
  loginWithEmail,
  loginWithGoogle,
  registerWithEmail,
  requestPasswordReset
} from "../services/auth.js";

const AuthShell: React.FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children
}) => (
  <div className="auth-screen min-h-screen flex items-center justify-center bg-[#050812] px-4 py-8">
    <Card className="w-full max-w-md border-dark-700/80 p-8 shadow-2xl shadow-black/80">
      <div className="text-center mb-8">
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 rounded-2xl bg-dark-700 flex items-center justify-center shadow-xl shadow-primary-500/20 border border-dark-600">
            <Logo className="w-12 h-12" />
          </div>
        </div>
        <h1 className="text-xl font-extrabold tracking-wider text-white">
          ITEM<span className="text-primary-500">HUB</span>
        </h1>
        <p className="text-xs text-gray-400 mt-2">{subtitle}</p>
        <h2 className="sr-only">{title}</h2>
      </div>
      {children}
    </Card>
  </div>
);

function GoogleMark() {
  return (
    <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#EA4335" d="M5.266 9.765A7.077 7.077 0 0 1 12 4.909c1.69 0 3.218.6 4.418 1.582L19.91 3C17.782 1.145 15.055 0 12 0 7.33 0 3.357 2.72 1.486 6.678l3.78 3.087Z" />
      <path fill="#4285F4" d="M23.49 12.275c0-.818-.073-1.609-.21-2.373H12v4.491h6.445a5.509 5.509 0 0 1-2.39 3.614l3.714 2.877c2.173-2.005 3.431-4.955 3.431-8.609Z" />
      <path fill="#FBBC05" d="M5.266 14.235 1.486 17.32A11.947 11.947 0 0 0 12 24c3.086 0 5.823-1.023 7.845-2.773l-3.714-2.877a7.127 7.127 0 0 1-4.131 1.159c-3.13 0-5.836-2.136-6.734-5.274Z" />
      <path fill="#34A853" d="M1.486 6.678A11.954 11.954 0 0 0 0 12c0 1.9.445 3.705 1.236 5.32l4.03-3.085A7.05 7.05 0 0 1 4.91 12c0-1.023.218-2 .61-2.886L1.486 6.678Z" />
    </svg>
  );
}

export const Login: React.FC = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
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

  return (
    <AuthShell title="Entrar" subtitle="Gestão de Publicações & Literatura Teocrática">
      {error && <div role="alert" className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs mb-4 font-medium">{error}</div>}
      <form onSubmit={handleLogin} className="space-y-4">
        <Input label="E-mail de Acesso" type="email" autoComplete="email" placeholder="nome@empresa.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <Input label="Senha de Acesso" type="password" autoComplete="current-password" placeholder="Sua senha" value={password} onChange={(event) => setPassword(event.target.value)} required />
        <div className="text-right">
          <Link to="/forgot-password" className="text-xs text-primary-500 hover:underline">Esqueceu a senha?</Link>
        </div>
        <Button type="submit" variant="primary" className="w-full py-2.5" isLoading={loading}>Entrar no Sistema</Button>
      </form>

      <div className="relative flex py-4 items-center">
        <div className="flex-grow border-t border-dark-700/60" />
        <span className="flex-shrink mx-4 text-gray-500 text-[10px] uppercase tracking-wider font-semibold">Ou conecte com</span>
        <div className="flex-grow border-t border-dark-700/60" />
      </div>
      <button
        type="button"
        onClick={() => void completeLogin(loginWithGoogle)}
        disabled={loading}
        className="w-full flex items-center justify-center gap-3 bg-white hover:bg-gray-100 text-gray-900 font-medium py-2.5 px-4 rounded-xl transition duration-200 border border-gray-200 shadow-sm text-sm disabled:opacity-50"
      >
        <GoogleMark />
        Continuar com o Google
      </button>
      <p className="text-center text-xs text-gray-400 mt-6 pt-6 border-t border-dark-700/60">
        Não possui conta? <Link to="/register" className="text-primary-500 hover:underline font-medium">Criar conta</Link>
      </p>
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
      {error && <div role="alert" className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs mb-4 font-medium">{error}</div>}
      {success ? (
        <div className="space-y-4 text-center">
          <p className="text-sm text-green-400">Enviamos um link de confirmação para {email}. Confirme o endereço e depois faça login.</p>
          <Link to="/login" className="text-xs text-primary-500 hover:underline font-medium">Ir para o login</Link>
        </div>
      ) : (
        <>
          <form onSubmit={handleRegister} className="space-y-4">
            <Input label="Nome Completo" type="text" autoComplete="name" placeholder="Seu nome" value={name} onChange={(event) => setName(event.target.value)} required />
            <Input label="E-mail" type="email" autoComplete="email" placeholder="nome@empresa.com" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <Input label="Senha" type="password" autoComplete="new-password" placeholder="12+ caracteres, maiúscula, minúscula e número" minLength={12} value={password} onChange={(event) => setPassword(event.target.value)} required />
            <Button type="submit" variant="primary" className="w-full py-2.5" isLoading={loading}>Criar Conta</Button>
          </form>
          <p className="text-center text-xs text-gray-400 mt-6">
            Já possui conta? <Link to="/login" className="text-primary-500 hover:underline font-medium">Fazer login</Link>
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
      <Card className="p-0 text-center">
        <h2 className="text-lg font-bold text-gray-100">Recuperação de Senha</h2>
        <p className="text-xs text-gray-400 mt-2 mb-4">Informe seu e-mail para receber um link seguro de redefinição.</p>
        {error && <div role="alert" className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs mb-4">{error}</div>}
        {sent ? (
          <p className="text-sm text-green-400">Confira sua caixa de entrada e a pasta de spam.</p>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <Input label="E-mail" placeholder="nome@empresa.com" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <Button type="submit" className="w-full" isLoading={loading}>Enviar Link de Recuperação</Button>
          </form>
        )}
        <p className="text-xs mt-4"><Link to="/login" className="text-primary-500 hover:underline font-medium">Voltar para o Login</Link></p>
      </Card>
    </AuthShell>
  );
};
