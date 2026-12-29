import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import React from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";

import { useConfirm } from "@/shared/components";

import { useAnchoredMenu } from "./useAnchoredMenu.js";

interface UserMenuProps {
  userName: string;
  userEmail?: string;
  userPhotoUrl?: string;
  accountCreatedAt?: string;
  userRole: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onLogout: () => void | Promise<void>;
}

const ROLE_LABELS: Record<string, string> = {
  VIEWER: "Somente consulta",
  USER: "Usuário",
  MODERATOR: "Moderador",
  ADMIN: "Administrador",
  SUPER_ADMIN: "Super administrador",
};

function formatMemberSince(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
}

export const UserMenu: React.FC<UserMenuProps> = ({
  userName,
  userEmail,
  userPhotoUrl,
  accountCreatedAt,
  userRole,
  isOpen,
  onOpenChange,
  onLogout,
}) => {
  const navigate = useNavigate();
  const { confirm } = useConfirm();
  const { triggerRef, panelRef, panelStyle, ready } = useAnchoredMenu(isOpen, () =>
    onOpenChange(false)
  );

  const roleLabel = ROLE_LABELS[userRole?.toUpperCase()] ?? userRole;
  const memberSince = formatMemberSince(accountCreatedAt);
  const initial = userName.trim().charAt(0).toUpperCase() || "U";

  const goTo = (path: string) => {
    onOpenChange(false);
    navigate(path);
  };

  const handleLogout = async () => {
    const accepted = await confirm({
      title: "Encerrar sessão",
      description: `Deseja sair da conta de ${userName}?`,
      confirmText: "Sair",
      variant: "danger",
      onConfirm: async () => {
        await onLogout();
      },
    });
    if (accepted) onOpenChange(false);
  };

  return (
    <div ref={triggerRef} className="relative">
      <button
        type="button"
        onClick={() => onOpenChange(!isOpen)}
        aria-label="Menu da conta"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="flex items-center gap-2 rounded-xl py-1 pl-1.5 pr-1 sm:pr-2 hover:bg-surface-muted motion-fast"
      >
        <span className="hidden sm:flex flex-col items-end leading-none">
          <span className="text-xs font-semibold text-ink">{userName}</span>
          <span className="text-[10px] text-ink-muted font-medium tracking-wide mt-0.5">{roleLabel}</span>
        </span>
        {userPhotoUrl ? (
          <img src={userPhotoUrl} alt="" className="h-8 w-8 rounded-lg object-cover border border-line" />
        ) : (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-xs font-bold text-white">
            {initial}
          </span>
        )}
        <ChevronDown
          className={`hidden h-3.5 w-3.5 text-ink-muted transition-transform duration-150 sm:block ${isOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {isOpen &&
          ready &&
          createPortal(
            <motion.div
              ref={panelRef}
              role="menu"
              aria-label="Menu da conta"
              initial={{ opacity: 0, y: 6, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
              style={panelStyle}
              className="liquid-glass liquid-glass--strong fixed z-[45] w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl max-sm:inset-x-3 max-sm:bottom-4 max-sm:top-auto max-sm:right-auto max-sm:w-auto"
            >
            <div className="flex items-center gap-3 border-b border-line px-4 py-4">
              {userPhotoUrl ? (
                <img
                  src={userPhotoUrl}
                  alt=""
                  className="h-11 w-11 shrink-0 rounded-xl object-cover border border-line"
                />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-base font-bold text-white">
                  {initial}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{userName}</p>
                {userEmail && <p className="truncate text-xs text-ink-secondary">{userEmail}</p>}
                <p className="mt-0.5 text-[11px] font-medium text-primary-text">{roleLabel}</p>
              </div>
            </div>

            {(memberSince || userEmail) && (
              <div className="border-b border-line px-4 py-3">
                {memberSince && (
                  <p className="text-[11px] text-ink-muted">
                    Membro desde <span className="font-medium text-ink-secondary">{memberSince}</span>
                  </p>
                )}
              </div>
            )}

            <div className="p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => goTo("/profile")}
                className="flex h-11 w-full items-center justify-start gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-none motion-fast"
              >
                <UserRound className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">Meu perfil</span>
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => goTo("/settings")}
                className="flex h-11 w-full items-center justify-start gap-3 rounded-xl px-3 text-left text-sm font-medium text-ink hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-none motion-fast"
              >
                <Settings className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">Configurações</span>
              </button>
              <div className="my-1 border-t border-line" />
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleLogout()}
                className="flex h-11 w-full items-center justify-start gap-3 rounded-xl px-3 text-left text-sm font-medium text-danger hover:bg-danger/10 focus-visible:bg-danger/10 focus-visible:outline-none motion-fast"
              >
                <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">Sair</span>
              </button>
            </div>
            </motion.div>,
            document.body
          )}
      </AnimatePresence>
    </div>
  );
};
