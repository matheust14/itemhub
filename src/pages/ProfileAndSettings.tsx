import {
  AppWindow,
  CheckCircle2,
  Database,
  Download,
  Monitor,
  Moon,
  Shield,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import React, { useRef } from "react";

import { usePermission } from "@/core/security/usePermission.js";

import { Button, Card, useConfirm, useToast } from "../components/UI.js";
import { useTheme } from "../contexts/ThemeContext.js";
import { useAuth } from "../hooks/useAuth.js";
import { coreStore } from "../services/api.js";
import type { ThemeMode } from "../theme/tokens.js";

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
        ? "Sua conta pode cadastrar e atualizar publicações e registrar movimentações de estoque."
        : "Sua conta pode consultar os dados, sem permissões para alterá-los.";

  return (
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
            <Shield className="w-4 h-4 text-primary-text" />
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
  );
};

export const Settings: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const canRestoreBackup = usePermission("restoreBackup");
  const canManageAdmins = usePermission("manageAdmins");
  const { mode, setMode } = useTheme();

  const handleExportBackup = async () => {
    try {
      const data = await coreStore.exportBackup();
      const blob = new Blob([data], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `itemhub_backup_${new Date().toISOString().split("T")[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      showToast("Arquivo de backup baixado com sucesso!", "success");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível gerar o backup.", "error");
    }
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const clearSelection = () => {
      if (fileInputRef.current) fileInputRef.current.value = "";
    };

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result;
      if (typeof content !== "string") {
        showToast("Não foi possível ler o arquivo selecionado.", "error");
        clearSelection();
        return;
      }
      try {
        await coreStore.importBackup(content);
        showToast("Dados de backup restaurados no banco de dados!", "success");
        setTimeout(() => window.location.reload(), 1000);
      } catch (error) {
        console.error("Falha ao importar backup:", error);
        showToast(error instanceof Error ? error.message : "Não foi possível importar o backup.", "error");
      } finally {
        clearSelection();
      }
    };
    reader.onerror = () => {
      showToast("Não foi possível ler o arquivo selecionado.", "error");
      clearSelection();
    };
    reader.readAsText(file);
  };

  const handleResetData = async () => {
    await confirm({
      title: "Confirmar redefinição do sistema",
      description: (
        <>
          Esta ação apagará permanentemente as publicações, movimentações, categorias, estantes e
          notificações; a auditoria será preservada. Digite <strong className="text-ink">REDEFINIR</strong>{" "}
          para continuar.
        </>
      ),
      confirmText: "Redefinir sistema",
      variant: "danger",
      requiredText: "REDEFINIR",
      onConfirm: async () => {
        await coreStore.resetAllData();
        showToast("Sistema restaurado aos padrões de fábrica!", "success");
        setTimeout(() => window.location.reload(), 1000);
      },
    });
  };

  const themeOptions: Array<{ value: ThemeMode; label: string; icon: React.ReactNode }> = [
    { value: "light", label: "Claro", icon: <Sun className="w-3.5 h-3.5" /> },
    { value: "dark", label: "Escuro", icon: <Moon className="w-3.5 h-3.5" /> },
    { value: "system", label: "Automático", icon: <Monitor className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
            <AppWindow className="w-4 h-4 text-primary-text" />
            Preferências da interface
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Personalize a aparência e o comportamento do sistema.
          </p>
        </div>

        <div className="space-y-3 max-w-xl">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 p-4 bg-surface-muted/50 rounded-xl border border-line">
            <div>
              <span className="text-sm font-semibold block text-ink">Aparência</span>
              <span className="text-xs text-ink-muted">
                Escolha entre modo claro, escuro ou do dispositivo
              </span>
            </div>
            <div
              className="inline-flex rounded-xl bg-surface p-1 border border-line gap-1"
              role="group"
              aria-label="Selecionar tema"
            >
              {themeOptions.map((opt) => {
                const active = mode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMode(opt.value)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium motion-fast ${
                      active
                        ? "bg-primary text-white shadow-ih-xs"
                        : "text-ink-secondary hover:text-ink hover:bg-surface-muted"
                    }`}
                  >
                    {opt.icon}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex justify-between items-center p-4 bg-surface-muted/50 rounded-xl border border-line">
            <div>
              <span className="text-sm font-semibold block text-ink">Sincronização em tempo real</span>
              <span className="text-xs text-ink-muted">
                Atualizações sincronizadas em tempo real pelo Firestore
              </span>
            </div>
            <span className="px-2.5 py-1 bg-success/10 border border-success/20 text-success font-semibold rounded-full text-xs">
              Ativo
            </span>
          </div>
        </div>
      </Card>

      <Card className="space-y-5">
        <div>
          <h2 className="font-display text-base font-bold text-ink flex items-center gap-2">
            <Database className="w-4 h-4 text-primary-text" />
            Gestão de dados &amp; backup
          </h2>
          <p className="text-xs text-ink-secondary mt-0.5">
            Exporte ou importe seus dados para manter cópias de segurança.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-5 bg-surface-muted/40 rounded-xl border border-line space-y-3">
            <div className="flex items-center gap-2.5 text-ink">
              <div className="w-9 h-9 rounded-xl bg-success/10 text-success flex items-center justify-center">
                <Download className="w-4 h-4" />
              </div>
              <span className="font-semibold text-sm">Fazer backup</span>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Gera um arquivo JSON com todas as publicações, categorias, estantes e registros atuais.
            </p>
            <Button variant="secondary" size="sm" className="w-full" onClick={handleExportBackup}>
              Baixar arquivo JSON
            </Button>
          </div>

          <div className="p-5 bg-surface-muted/40 rounded-xl border border-line space-y-3">
            <div className="flex items-center gap-2.5 text-ink">
              <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary-text flex items-center justify-center">
                <Upload className="w-4 h-4" />
              </div>
              <span className="font-semibold text-sm">Restaurar dados</span>
            </div>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Carrega um backup JSON exportado anteriormente no sistema.
            </p>
            {canRestoreBackup ? (
              <>
                <input
                  type="file"
                  accept=".json"
                  ref={fileInputRef}
                  onChange={handleImportBackup}
                  className="hidden"
                />
                <Button
                  variant="primary"
                  size="sm"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Importar backup JSON
                </Button>
              </>
            ) : (
              <p className="text-xs text-ink-muted">
                Restaurar backup exige permissão de Moderador ou Administrador.
              </p>
            )}
          </div>
        </div>
      </Card>

      {canManageAdmins && (
        <Card className="border-danger/30 bg-danger/5 space-y-4">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
            <div>
              <h3 className="font-display font-bold text-danger text-sm flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                Zona de risco — Redefinir banco de dados
              </h3>
              <p className="text-xs text-ink-secondary mt-1">
                Apaga todas as publicações e movimentações, preservando a trilha de auditoria.
              </p>
            </div>
            <Button variant="danger" size="sm" onClick={handleResetData}>
              Redefinir sistema
            </Button>
          </div>
        </Card>
      )}
      {dialog}
    </div>
  );
};
