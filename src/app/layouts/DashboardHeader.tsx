import React from "react";

import { RefBackIcon, RefSearchIcon } from "@/shared/components/refIcons";

import { NotificationBell } from "./NotificationBell.js";
import { UserMenu } from "./UserMenu.js";

interface DashboardHeaderProps {
  pathname: string;
  userName: string;
  userEmail?: string;
  userPhotoUrl?: string;
  accountCreatedAt?: string;
  userRole: string;
  isAdmin: boolean;
  isBellOpen: boolean;
  onBellOpenChange: (isOpen: boolean) => void;
  isUserMenuOpen: boolean;
  onUserMenuOpenChange: (isOpen: boolean) => void;
  onLogout: () => void | Promise<void>;
  onBack: () => void;
  onOpenSearch: () => void;
  isSearchOpen?: boolean;
}

/** Barra superior fina: voltar (sub-páginas), busca, notificações e avatar. */
export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  pathname,
  userName,
  userEmail,
  userPhotoUrl,
  accountCreatedAt,
  userRole,
  isAdmin,
  isBellOpen,
  onBellOpenChange,
  isUserMenuOpen,
  onUserMenuOpenChange,
  onLogout,
  onBack,
  onOpenSearch,
  isSearchOpen = false,
}) => (
  <header className="ih-keyboard-hide flex h-14 shrink-0 items-center justify-between px-4 sm:px-6">
    <div className="flex flex-1 items-center gap-2 min-w-0">
      {(pathname !== "/" || isSearchOpen) && (
        <button
          type="button"
          onClick={onBack}
          className="ih-icon-btn md:hidden"
          title="Voltar para a tela anterior"
          aria-label="Voltar"
        >
          <RefBackIcon size={20} aria-hidden="true" />
        </button>
      )}
    </div>

    <div className="flex items-center gap-2 shrink-0">
      <button
        type="button"
        onClick={onOpenSearch}
        className="ih-icon-btn"
        aria-label="Buscar itens"
        title="Buscar"
      >
        <RefSearchIcon size={20} aria-hidden="true" />
      </button>

      <NotificationBell isAdmin={isAdmin} isOpen={isBellOpen} onOpenChange={onBellOpenChange} />
      <UserMenu
        userName={userName}
        userEmail={userEmail}
        userPhotoUrl={userPhotoUrl}
        accountCreatedAt={accountCreatedAt}
        userRole={userRole}
        isOpen={isUserMenuOpen}
        onOpenChange={onUserMenuOpenChange}
        onLogout={onLogout}
      />
    </div>
  </header>
);
