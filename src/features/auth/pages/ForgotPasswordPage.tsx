import React, { useState } from "react";
import { Link } from "react-router-dom";

import { getAuthErrorMessage, requestPasswordReset } from "@/services/auth.js";
import { Button, Input, useToast } from "@/shared/components";

import { AuthShell } from "./AuthShared.js";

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
