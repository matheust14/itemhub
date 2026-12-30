import {
  Download,
  Monitor,
  Moon,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import React, { useRef } from "react";

import { useTheme } from "@/contexts/ThemeContext.js";
import { usePermission } from "@/core/security/usePermission.js";
import { coreStore } from "@/services/api.js";
import {
  Button,
  Card,
  PageHeader,
  SectionCardHeader,
  SectionPanel,
  useConfirm,
  useToast,
} from "@/shared/components";
import { RefSlidersIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { ThemeMode } from "@/theme/tokens.js";

export const Settings: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const canRestoreBackup = usePermission("restoreBackup");
  const canManageAdmins = usePermission("manageAdmins");
  const { mode, setMode } = useTheme();
  const accent = SECTION_TONES.settings.accent;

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
    { value: "light", label: "Claro", icon: <Sun size={17} strokeWidth={1.7} aria-hidden="true" /> },
    { value: "dark", label: "Escuro", icon: <Moon size={17} strokeWidth={1.7} aria-hidden="true" /> },
    { value: "system", label: "Auto", icon: <Monitor size={17} strokeWidth={1.7} aria-hidden="true" /> },
  ];

  return (
    <div className="ih-wrap ih-wrap--settings">
      <div className="ih-page">
        <PageHeader
          icon={RefSlidersIcon}
          accent={accent}
          title="Configurações"
          description="Interface, backup e administração"
        />

        <SectionPanel accent={accent} title="Aparência">
          <p className="mb-3 text-xs text-ink-muted">Modo claro, escuro ou do dispositivo</p>
          <div className="flex gap-2" role="group" aria-label="Selecionar tema">
            {themeOptions.map((opt) => {
              const active = mode === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMode(opt.value)}
                  aria-pressed={active}
                  className={`ih-tap inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border text-sm font-semibold whitespace-nowrap ${
                    active
                      ? "border-transparent bg-primary text-[rgb(var(--ih-on-primary))]"
                      : "border-line bg-surface text-ink hover:brightness-110"
                  }`}
                >
                  {opt.icon}
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </SectionPanel>

        <SectionPanel accent={accent} title="Sincronização em tempo real">
          <p className="text-xs text-ink-muted">Ativa pelo Firestore</p>
        </SectionPanel>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SectionPanel accent={accent} title="Fazer backup">
            <p className="mb-3 text-xs text-ink-muted">
              Arquivo JSON com os dados do sistema.
            </p>
            <Button variant="primary" className="w-full" onClick={handleExportBackup}>
              <Download size={17} strokeWidth={1.7} aria-hidden="true" />
              Baixar backup
            </Button>
          </SectionPanel>

          <SectionPanel accent={accent} title="Restaurar backup">
            <p className="mb-3 text-xs text-ink-muted">
              Importe um arquivo salvo.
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
                  variant="secondary"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={17} strokeWidth={1.7} aria-hidden="true" />
                  Importar arquivo
                </Button>
              </>
            ) : (
              <p className="text-xs text-ink-muted">
                Restaurar backup exige permissão de Moderador ou Administrador.
              </p>
            )}
          </SectionPanel>
        </div>

        {canManageAdmins && (
          <Card className="!p-0 border-danger/30 bg-danger/5">
            <SectionCardHeader
              icon={Trash2}
              tone="danger"
              title="Zona de risco — Redefinir banco de dados"
              description="Apaga todas as publicações e movimentações, preservando a trilha de auditoria."
              action={
                <Button variant="danger" size="sm" onClick={handleResetData}>
                  Redefinir sistema
                </Button>
              }
            />
          </Card>
        )}
      </div>
      {dialog}
    </div>
  );
};
