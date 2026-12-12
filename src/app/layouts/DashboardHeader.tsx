import { ArrowLeft, Menu, Search } from "lucide-react";
import React from "react";

import { ThemeToggle } from "@/shared/components";

import { NotificationBell } from "./NotificationBell.js";
import { UserMenu } from "./UserMenu.js";

interface DashboardHeaderProps {
  isCompact: boolean;
  pathname: string;
  sectionTitle: string;
  pageTitle: string;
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
  onOpenMenu: () => void;
  onBack: () => void;
  onOpenSearch: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  isCompact,
  pathname,
  sectionTitle,
  pageTitle,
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
  onOpenMenu,
  onBack,
  onOpenSearch,
}) => (
  <header className="h-16 border-b border-line bg-surface/90 backdrop-blur-md px-4 sm:px-6 flex justify-between items-center shrink-0">
    <div className="flex flex-1 items-center gap-2 min-w-0 sm:gap-3">
      {isCompact && (
        <button
          type="button"
          onClick={onOpenMenu}
          className="w-9 h-9 sm:w-10 sm:h-10 inline-flex items-center justify-center bg-surface-muted hover:bg-surface-subtle rounded-xl text-ink motion-fast shrink-0"
          aria-label="Abrir menu"
        >
          <Menu className="w-4 h-4" strokeWidth={2.5} />
        </button>
      )}

      {pathname !== "/" && (
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink rounded-xl motion-fast flex items-center justify-center shrink-0"
          title="Voltar para a tela anterior"
          aria-label="Voltar"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={2.5} />
        </button>
      )}

      <div className="flex flex-col min-w-0">
        <span className="text-[11px] text-ink-muted font-medium truncate">{sectionTitle}</span>
        <h2 className="font-display text-sm font-semibold text-ink truncate">{pageTitle || "Plataforma"}</h2>
      </div>
    </div>

    <div className="flex items-center gap-1.5 shrink-0 sm:gap-2.5">
      <button
        type="button"
        onClick={onOpenSearch}
        className="h-9 w-9 sm:w-auto sm:px-3 bg-surface hover:bg-surface-muted rounded-xl motion-fast text-ink-secondary hover:text-ink inline-flex items-center justify-center"
        aria-label="Buscar itens"
        title="Buscar"
      >
        <Search className="w-4 h-4" strokeWidth={2.5} />
      </button>

      <ThemeToggle compact />
      <NotificationBell isAdmin={isAdmin} isOpen={isBellOpen} onOpenChange={onBellOpenChange} />

      <div className="w-px h-5 bg-line hidden sm:block mx-0.5" />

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
