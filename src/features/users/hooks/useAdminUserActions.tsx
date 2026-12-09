import { useCallback } from "react";

import { useConfirm, useToast } from "@/shared/components";

import {
  type AdminUser,
  type AppRole,
  removeUserAccess,
  setUserBlocked,
  updateUserRole,
} from "../services/adminUsers.js";
import { ROLE_LABELS } from "../utils/adminUserDisplay.js";

type UserAction =
  | { type: "ROLE"; user: AdminUser; role: AppRole }
  | { type: "BLOCK"; user: AdminUser; blocked: boolean }
  | { type: "REMOVE"; user: AdminUser };

function actionCopy(action: UserAction): {
  title: string;
  description: React.ReactNode;
  button: string;
  danger: boolean;
} {
  if (action.type === "ROLE") {
    return {
      title: "Alterar papel do usuário",
      description: (
        <>
          Usuário afetado: <strong className="text-ink">{action.user.displayName}</strong> (
          {action.user.email}).
          <br />
          Papel:{" "}
          <strong className="text-ink">
            {ROLE_LABELS[action.user.role]} → {ROLE_LABELS[action.role]}
          </strong>
          .<br />A alteração será aplicada em tempo real nesta sessão, sem precisar sair e entrar novamente.
        </>
      ),
      button: "Alterar papel",
      danger: false,
    };
  }
  if (action.type === "BLOCK") {
    return {
      title: action.blocked ? "Bloquear acesso" : "Desbloquear acesso",
      description: (
        <>
          Usuário afetado: <strong className="text-ink">{action.user.displayName}</strong> (
          {action.user.email}).
          <br />
          Papel:{" "}
          <strong className="text-ink">
            {ROLE_LABELS[action.user.role]} → {ROLE_LABELS[action.user.role]}
          </strong>
          .<br />
          Status:{" "}
          <strong className="text-ink">{action.blocked ? "Ativo → Bloqueado" : "Bloqueado → Ativo"}</strong>.
          <br />
          {action.blocked
            ? "O acesso será bloqueado e as sessões existentes serão revogadas."
            : "O acesso será liberado; o usuário poderá entrar novamente."}
        </>
      ),
      button: action.blocked ? "Bloquear usuário" : "Desbloquear usuário",
      danger: action.blocked,
    };
  }
  return {
    title: "Remover acesso do usuário",
    description: (
      <>
        Usuário afetado: <strong className="text-ink">{action.user.displayName}</strong> ({action.user.email}
        ).
        <br />
        Papel:{" "}
        <strong className="text-ink">
          {ROLE_LABELS[action.user.role]} → {ROLE_LABELS[action.user.role]}
        </strong>
        .<br />
        Status:{" "}
        <strong className="text-ink">
          {action.user.active ? "Ativo → Removido" : "Bloqueado → Removido"}
        </strong>
        .<br />A conta será removida do Firebase Authentication, as sessões serão revogadas e a auditoria será
        mantida.
      </>
    ),
    button: "Remover acesso",
    danger: true,
  };
}

export function useAdminUserActions() {
  const { confirm, dialog } = useConfirm();
  const { showToast } = useToast();

  const undoAction = useCallback(
    async (action: Exclude<UserAction, { type: "REMOVE" }>) => {
      try {
        if (action.type === "ROLE") {
          await updateUserRole(action.user.uid, action.user.role);
          showToast(`Papel de ${action.user.displayName} restaurado.`, "success");
        } else {
          await setUserBlocked(action.user.uid, !action.blocked);
          showToast(
            action.blocked
              ? `Acesso de ${action.user.displayName} liberado.`
              : `Acesso de ${action.user.displayName} bloqueado.`,
            "success"
          );
        }
      } catch (error) {
        showToast(error instanceof Error ? error.message : "Não foi possível desfazer a ação.", "error");
      }
    },
    [showToast]
  );

  const executeAction = useCallback(
    async (action: UserAction) => {
      if (action.type === "ROLE" && action.role === action.user.role) return;
      const copy = actionCopy(action);
      await confirm({
        title: copy.title,
        description: copy.description,
        confirmText: copy.button,
        variant: copy.danger ? "danger" : "primary",
        requiredText: action.type === "REMOVE" ? "REMOVER" : undefined,
        onConfirm: async () => {
          if (action.type === "ROLE") {
            await updateUserRole(action.user.uid, action.role);
            showToast("Papel do usuário atualizado.", "success", {
              label: "Desfazer",
              onClick: () => undoAction(action),
            });
          } else if (action.type === "BLOCK") {
            await setUserBlocked(action.user.uid, action.blocked);
            showToast(
              action.blocked ? "Acesso do usuário bloqueado." : "Acesso do usuário liberado.",
              "success",
              {
                label: "Desfazer",
                onClick: () => undoAction(action),
              }
            );
          } else {
            await removeUserAccess(action.user.uid);
            showToast("Acesso do usuário removido. A auditoria foi preservada.", "success");
          }
        },
      });
    },
    [confirm, showToast, undoAction]
  );

  return { executeAction, dialog };
}
