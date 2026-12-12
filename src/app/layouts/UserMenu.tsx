import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, LogOut, Settings, UserRound } from "lucide-react";
import React, { useEffect } from "react";
import { useNavigate } from "react-router-dom";

import { useConfirm } from "@/shared/components";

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

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (isOpen && !target.closest(".user-menu-container")) {
        onOpenChange(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onOpenChange]);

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
    <div className="user-menu-container relative">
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
        {isOpen && (
          <motion.div
            role="menu"
            aria-label="Menu da conta"
            initial={{ opacity: 0, y: 6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            className="absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-line bg-surface-elevated shadow-ih-lg max-sm:fixed max-sm:inset-x-3 max-sm:bottom-4 max-sm:top-auto max-sm:mt-0 max-sm:w-auto"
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
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink hover:bg-surface-muted motion-fast"
              >
                <UserRound className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                Meu perfil
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => goTo("/settings")}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink hover:bg-surface-muted motion-fast"
              >
                <Settings className="h-4 w-4 text-ink-muted" aria-hidden="true" />
                Configurações
              </button>
              <div className="my-1 border-t border-line" />
              <button
                type="button"
                role="menuitem"
                onClick={() => void handleLogout()}
                className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-danger hover:bg-danger/10 motion-fast"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sair
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
