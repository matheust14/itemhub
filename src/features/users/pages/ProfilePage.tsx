import { CheckCircle2, Shield, User } from "lucide-react";
import React from "react";

import { usePermission } from "@/core/security/usePermission.js";
import { useAuth } from "@/hooks/useAuth.js";
import { Card, IconBadge, PageHeader } from "@/shared/components";

export const Profile: React.FC = () => {
  const { user, role } = useAuth();
  const userName = user?.displayName || "Usuário";
  const userRole = role;
  const userEmail = user?.email || "";
  const userPicture = user?.photoURL;
  const authProvider = user?.providerData.some((provider) => provider.providerId === "google.com")
    ? "GOOGLE"
    : "FIREBASE";
  const isAdministrator = usePermission("managePermissions");
  const accessLabel = isAdministrator
    ? "Acesso administrativo"
    : role === "MODERATOR"
      ? "Moderação"
      : role === "USER"
        ? "Gestão operacional"
        : "Somente consulta";
  const accessDescription = isAdministrator
    ? "Sua conta possui permissões administrativas para gerenciar usuários, configurações e dados do ItemHub."
    : role === "MODERATOR"
      ? "Sua conta pode gerenciar publicações, categorias, estantes e exclusões autorizadas."
      : role === "USER"
        ? "Sua conta pode cadastrar e atualizar publicações e registrar movimentações de exemplares."
        : "Sua conta pode consultar os dados, sem permissões para alterá-los.";

  return (
    <div className="space-y-6">
      <PageHeader
        icon={User}
        title="Perfil"
        description="Seus dados de conta e nível de acesso no ItemHub."
      />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-1 text-center flex flex-col items-center justify-center p-8">
          {userPicture ? (
            <img
              src={userPicture}
              alt={userName}
              className="w-20 h-20 rounded-2xl object-cover shadow-ih-sm mb-4 border border-line"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-primary text-white flex items-center justify-center font-display text-3xl font-bold shadow-ih-sm mb-4">
              {userName[0]?.toUpperCase()}
            </div>
          )}
          <h2 className="font-display font-bold text-ink text-lg">{userName}</h2>
          <div className="flex flex-wrap justify-center items-center gap-2 mt-2.5">
            <span className="text-[11px] font-medium text-ink-secondary uppercase bg-surface-muted px-2.5 py-1 rounded-full border border-line">
              {userRole}
            </span>
            <span
              className={`text-[11px] font-medium px-2.5 py-1 rounded-full border ${
                authProvider === "GOOGLE"
                  ? "bg-primary/10 text-primary-text border-primary/20"
                  : "bg-surface-muted text-ink-secondary border-line"
              }`}
            >
              {authProvider === "GOOGLE" ? "Google" : "E-mail e senha"}
            </span>
          </div>
        </Card>

        <Card className="md:col-span-2 space-y-5">
          <div>
            <h3 className="font-display font-bold text-ink text-base flex items-center gap-2">
              <IconBadge icon={Shield} tone="primary" size="sm" />
              Credenciais &amp; permissões
            </h3>
            <p className="text-xs text-ink-muted mt-0.5">Detalhes da conta autenticada no sistema.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-surface-muted/50 rounded-xl border border-line">
              <span className="text-xs text-ink-muted block mb-1">E-mail de acesso</span>
              <span className="text-sm text-ink font-medium break-all">{userEmail}</span>
            </div>
            <div className="p-4 bg-surface-muted/50 rounded-xl border border-line">
              <span className="text-xs text-ink-muted block mb-1">Nível de privilégio</span>
              <span className="text-sm text-success font-semibold inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                {accessLabel}
              </span>
            </div>
          </div>

          <p className="text-xs text-ink-secondary leading-relaxed border-t border-line pt-4">
            {accessDescription}
          </p>
        </Card>
      </div>
    </div>
  );
};
