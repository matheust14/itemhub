import { CheckCircle2, Shield } from "lucide-react";
import React from "react";

import { usePermission } from "@/core/security/usePermission.js";
import { useAuth } from "@/hooks/useAuth.js";
import { PageHeader, SectionPanel } from "@/shared/components";
import { RefUserIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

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
  const accent = SECTION_TONES.profile.accent;

  return (
    <div className="ih-wrap ih-wrap--profile">
      <div className="ih-page">
        <PageHeader
          icon={RefUserIcon}
          accent={accent}
          title="Perfil"
          description="Conta e nível de acesso"
        />

        <SectionPanel accent={accent}>
          <div className="py-3 text-center">
            {userPicture ? (
              <img
                src={userPicture}
                alt={userName}
                className="mx-auto h-20 w-20 rounded-2xl border border-line object-cover shadow-ih-sm"
              />
            ) : (
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-primary text-3xl font-bold text-white shadow-ih-sm">
                {userName[0]?.toUpperCase()}
              </div>
            )}
            <div className="mt-2 text-2xl font-bold text-ink">{userName.toUpperCase()}</div>
            <div className="mt-1 text-xs font-medium uppercase tracking-wide text-ink-secondary">
              {userRole} · {authProvider === "GOOGLE" ? "Google" : "E-mail e senha"}
            </div>
          </div>
        </SectionPanel>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SectionPanel accent={accent} title="E-mail de acesso">
            <p className="break-all text-sm text-ink">{userEmail}</p>
          </SectionPanel>
          <SectionPanel accent={accent} title="Nível de privilégio">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink">
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
              {accessLabel}
            </p>
          </SectionPanel>
        </div>

        <SectionPanel accent={accent} title="Permissões">
          <p className="text-xs leading-relaxed text-ink-secondary">{accessDescription}</p>
          <p className="mt-3 inline-flex items-center gap-1.5 border-t border-line pt-3 text-xs text-ink-muted">
            <Shield className="h-3.5 w-3.5" aria-hidden="true" />
            Detalhes da conta autenticada no sistema.
          </p>
        </SectionPanel>
      </div>
    </div>
  );
};
