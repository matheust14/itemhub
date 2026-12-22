import { CheckCircle2 } from "lucide-react";
import React, { useState } from "react";
import { Link } from "react-router-dom";

import { getAuthErrorMessage, registerWithEmail } from "@/services/auth.js";
import { Button, Input, useToast } from "@/shared/components";

import { AuthShell } from "./AuthShared.js";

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
          <div className="w-11 h-11 rounded-full bg-success-solid text-white mx-auto flex items-center justify-center shadow-ih-xs ring-1 ring-black/5">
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
