import React, { useRef, useState } from "react";
import { Card, Button, Input, Modal, useToast } from "../components/UI.js";
import { Shield, AppWindow, Database, Download, Upload, Trash2, CheckCircle2 } from "lucide-react";
import { coreStore } from "../services/api.js";
import { useAuth } from "../hooks/useAuth.js";

export const Profile: React.FC = () => {
  const { user, role } = useAuth();
  const userName = user?.displayName || "Usuário";
  const userRole = role;
  const userEmail = user?.email || "";
  const userPicture = user?.photoURL;
  const authProvider = user?.providerData.some((provider) => provider.providerId === "google.com") ? "GOOGLE" : "FIREBASE";

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <Card className="md:col-span-1 text-center flex flex-col items-center justify-center p-8">
        {userPicture ? (
          <img src={userPicture} alt={userName} className="w-20 h-20 rounded-2xl object-cover shadow-xl shadow-primary-500/20 mb-4 border-2 border-primary-500/30" />
        ) : (
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-primary-600 to-accent-blue flex items-center justify-center text-white text-3xl font-bold shadow-xl shadow-primary-500/20 mb-4 border border-primary-400/20">
            {userName[0]}
          </div>
        )}
        <h2 className="font-bold text-gray-100 text-base">{userName}</h2>
        <div className="flex items-center gap-2 mt-2">
          <span className="text-[10px] font-mono text-gray-400 uppercase bg-dark-900 px-2.5 py-1 rounded-full border border-dark-700">{userRole}</span>
          <span className={`text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded-full border ${authProvider === 'GOOGLE' ? 'bg-primary-500/10 text-accent-blue border-accent-blue/30' : 'bg-dark-900 text-gray-400 border-dark-700'}`}>
            {authProvider === 'GOOGLE' ? 'Google' : 'E-mail e senha'}
          </span>
        </div>
      </Card>

      <Card className="md:col-span-2 space-y-4 text-xs">
        <h3 className="font-bold text-gray-200 text-sm flex items-center gap-2">
          <Shield className="w-4 h-4 text-primary-500" />
          Ficha do Agente de Auditoria
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-3.5 bg-dark-900/50 rounded-xl border border-dark-700">
            <span className="text-gray-500 block mb-1">E-mail de Acesso</span>
            <span className="text-gray-200 font-mono font-medium">{userEmail}</span>
          </div>
          <div className="p-3.5 bg-dark-900/50 rounded-lg border border-dark-700">
            <span className="text-gray-500 block mb-1">Nível de Privilégio</span>
            <span className="text-green-400 font-semibold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              ACESSO IRRESTRITO
            </span>
          </div>
        </div>
        <p className="text-gray-400 leading-relaxed text-[11px]">
          Sua conta possui permissão completa para homologar taxonomias, executar relatórios e inspecionar a trilha de auditoria do ItemHub.
        </p>
      </Card>
    </div>
  );
};

export const Settings: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [resetConfirmationText, setResetConfirmationText] = useState("");
  const { showToast } = useToast();
  const { role } = useAuth();

  const handleExportBackup = () => {
    const data = coreStore.exportBackup();
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `itemhub_backup_${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    URL.revokeObjectURL(url);
    showToast("Arquivo de backup baixado com sucesso!", "success");
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      const ok = await coreStore.importBackup(content);
      if (ok) {
        showToast("Dados de backup restaurados no banco de dados!", "success");
        setTimeout(() => window.location.reload(), 1000);
      } else {
        showToast("Erro ao importar arquivo. Verifique se o formato está correto.", "error");
      }
    };
    reader.readAsText(file);
  };

  const handleResetData = async () => {
    setIsResetting(true);
    try {
      await coreStore.resetAllData();
      showToast("Sistema restaurado aos padrões de fábrica!", "success");
      setIsResetModalOpen(false);
      setTimeout(() => window.location.reload(), 1000);
    } catch (err: any) {
      showToast(err.message || "Erro ao restaurar sistema.", "error");
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card className="space-y-6 text-xs">
        <div>
          <h2 className="text-sm font-bold text-gray-100 flex items-center gap-2">
            <AppWindow className="w-4 h-4 text-accent-blue" />
            Preferências da Interface
          </h2>
          <p className="text-xs text-gray-400">Personalize o comportamento visual do sistema.</p>
        </div>

        <div className="space-y-3 max-w-md">
          <div className="flex justify-between items-center p-3.5 bg-dark-900/40 rounded-xl border border-dark-700">
            <div>
              <span className="font-semibold block text-gray-200">Tema Principal</span>
              <span className="text-[11px] text-gray-500">Dark Mode de alta performance</span>
            </div>
            <span className="px-2.5 py-1 bg-primary-500/10 border border-primary-500/30 text-accent-blue font-bold rounded-lg text-[10px]">ATIVO</span>
          </div>

          <div className="flex justify-between items-center p-3.5 bg-dark-900/40 rounded-xl border border-dark-700">
            <div>
              <span className="font-semibold block text-gray-200">Sincronização em Tempo Real</span>
              <span className="text-[11px] text-gray-500">Atualizações sincronizadas em tempo real pelo Firestore</span>
            </div>
            <span className="text-green-400 font-bold font-mono">LIGADO</span>
          </div>
        </div>
      </Card>

      <Card className="space-y-6 text-xs border-l-4 border-primary-500">
        <div>
          <h2 className="text-sm font-bold text-gray-100 flex items-center gap-2">
            <Database className="w-4 h-4 text-primary-500" />
            Gestão de Dados & Backup
          </h2>
          <p className="text-xs text-gray-400">Exporte ou importe seus dados para evitar perdas.</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="p-4 bg-dark-900/50 rounded-xl border border-dark-700 space-y-3">
            <div className="flex items-center gap-3 text-gray-200">
              <Download className="w-5 h-5 text-green-400" />
              <span className="font-bold">Fazer Backup</span>
            </div>
            <p className="text-[11px] text-gray-500 leading-relaxed">Gera um arquivo com todas as publicações e logs atuais.</p>
            <Button variant="secondary" size="sm" className="w-full" onClick={handleExportBackup}>Baixar Arquivo JSON</Button>
          </div>

          <div className="p-4 bg-dark-900/50 rounded-xl border border-dark-700 space-y-3">
            <div className="flex items-center gap-3 text-gray-200">
              <Upload className="w-5 h-5 text-primary-400" />
              <span className="font-bold">Restaurar Dados</span>
            </div>
            <p className="text-[11px] text-gray-500 leading-relaxed">Carrega um backup feito anteriormente no sistema.</p>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImportBackup}
              accept=".json"
              className="hidden"
            />
            <Button variant="secondary" size="sm" className="w-full" onClick={() => fileInputRef.current?.click()}>Selecionar Arquivo</Button>
          </div>
        </div>

        <div className="pt-4 border-t border-dark-700 space-y-4">
          <div>
            <h3 className="text-red-400 font-bold flex items-center gap-2">
              <Trash2 className="w-3.5 h-3.5" />
              Zona de Perigo
            </h3>
            <p className="text-[11px] text-gray-500 mt-1">Estas ações apagam dados permanentemente no Banco de Dados.</p>
          </div>
          {["ADMIN", "SUPER_ADMIN"].includes(role) && (
            <Button
              variant="danger"
              size="sm"
              className="gap-2"
              onClick={() => {
                setResetConfirmationText("");
                setIsResetModalOpen(true);
              }}
            >
              <Trash2 className="w-4 h-4" />
              Limpar dados operacionais
            </Button>
          )}
        </div>
      </Card>

      {/* Modal de Reset */}
      <Modal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        title="Confirmar Restauração do Banco de Dados"
        onConfirm={handleResetData}
        confirmText="Restaurar de Fábrica"
        confirmVariant="danger"
        isLoading={isResetting}
        confirmDisabled={resetConfirmationText !== "REDEFINIR"}
      >
        <div className="space-y-4">
          <p className="leading-relaxed">
            Esta ação apagará permanentemente as publicações, movimentações, categorias, estantes e notificações.
            A auditoria será preservada. Digite REDEFINIR para continuar.
          </p>
          <Input
            label="Confirmação"
            autoComplete="off"
            value={resetConfirmationText}
            onChange={(event) => setResetConfirmationText(event.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};
