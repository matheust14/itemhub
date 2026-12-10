import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, Loader2, Menu, Search, Wifi, WifiOff, X } from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";

import type { SyncStatus } from "@/hooks/useSyncStatus.js";
import { ThemeToggle } from "@/shared/components";

import { NotificationBell } from "./NotificationBell.js";

interface DashboardHeaderProps {
  isCompact: boolean;
  pathname: string;
  sectionTitle: string;
  pageTitle: string;
  syncStatus: SyncStatus;
  syncStatusLabel: string;
  userName: string;
  userRole: string;
  isAdmin: boolean;
  isBellOpen: boolean;
  onBellOpenChange: (isOpen: boolean) => void;
  onOpenMenu: () => void;
  onBack: () => void;
  onOpenSearch: () => void;
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  isCompact,
  pathname,
  sectionTitle,
  pageTitle,
  syncStatus,
  syncStatusLabel,
  userName,
  userRole,
  isAdmin,
  isBellOpen,
  onBellOpenChange,
  onOpenMenu,
  onBack,
  onOpenSearch,
}) => (
  <header className="h-16 border-b border-line bg-surface/90 backdrop-blur-md px-4 sm:px-6 flex justify-between items-center shrink-0">
    <div className="flex items-center gap-3 min-w-0">
      {isCompact && (
        <button
          type="button"
          onClick={onOpenMenu}
          className="w-10 h-10 inline-flex items-center justify-center bg-surface-muted hover:bg-surface-subtle rounded-xl text-ink border border-line motion-fast shrink-0"
          aria-label="Abrir menu"
        >
          <Menu className="w-4 h-4" strokeWidth={2.5} />
        </button>
      )}

      {pathname !== "/" && (
        <button
          type="button"
          onClick={onBack}
          className="w-9 h-9 bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink rounded-xl border border-line motion-fast flex items-center justify-center shrink-0"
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

    <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
      <span
        role="status"
        aria-live="polite"
        aria-label={syncStatusLabel}
        title={syncStatusLabel}
        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium border ${
          syncStatus === "offline"
            ? "bg-warning/10 text-warning border-warning/20"
            : syncStatus === "syncing"
              ? "bg-primary/10 text-primary-text border-primary/20"
              : "bg-success/10 text-success border-success/20"
        }`}
      >
        {syncStatus === "offline" ? (
          <WifiOff className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        ) : syncStatus === "syncing" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <Wifi className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
        )}
        <span className="hidden md:inline">
          {syncStatus === "offline" ? "Offline" : syncStatus === "syncing" ? "Sincronizando" : "Sincronizado"}
        </span>
      </span>

      <button
        type="button"
        onClick={onOpenSearch}
        className="h-9 px-2.5 sm:px-3 bg-surface hover:bg-surface-muted rounded-xl motion-fast text-ink-secondary hover:text-ink border border-line inline-flex items-center gap-2"
        aria-label="Buscar itens"
        title="Buscar (Ctrl+K)"
      >
        <Search className="w-4 h-4" strokeWidth={2.5} />
        <kbd className="hidden lg:inline-block text-[10px] font-mono text-ink-muted bg-surface-muted px-1.5 py-0.5 rounded border border-line">
          Ctrl K
        </kbd>
      </button>

      <ThemeToggle compact />
      <NotificationBell isAdmin={isAdmin} isOpen={isBellOpen} onOpenChange={onBellOpenChange} />

      <div className="w-px h-5 bg-line hidden sm:block mx-0.5" />

      <Link
        to="/profile"
        className="hidden sm:flex items-center gap-2.5 rounded-xl py-1 px-1.5 hover:bg-surface-muted motion-fast"
      >
        <div className="text-right">
          <span className="text-xs font-semibold text-ink block leading-none mb-0.5">{userName}</span>
          <span className="text-[10px] text-ink-muted font-medium tracking-wide">{userRole}</span>
        </div>
        <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-display font-bold text-xs">
          {userName[0]?.toUpperCase()}
        </div>
      </Link>
    </div>
  </header>
);

interface GlobalSearchDialogProps {
  isOpen: boolean;
  value: string;
  onChange: (value: string) => void;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  onClose: () => void;
}

export const GlobalSearchDialog: React.FC<GlobalSearchDialogProps> = ({
  isOpen,
  value,
  onChange,
  onSubmit,
  onClose,
}) => (
  <AnimatePresence>
    {isOpen && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 pt-[15vh]"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <motion.form
          role="dialog"
          aria-modal="true"
          aria-label="Busca global de itens"
          onSubmit={onSubmit}
          initial={{ opacity: 0, y: -10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.98 }}
          transition={{ duration: 0.18 }}
          className="flex w-full max-w-xl items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 shadow-ih-lg"
        >
          <Search className="ml-2 h-4 w-4 shrink-0 text-ink-muted" strokeWidth={2.5} aria-hidden="true" />
          <input
            autoFocus
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder="Buscar publicações por nome..."
            aria-label="Buscar publicações por nome"
            className="min-w-0 flex-1 bg-transparent px-1 py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted"
          />
          <button
            type="submit"
            className="min-h-10 rounded-xl bg-primary px-4 text-xs font-semibold text-white hover:bg-primary-hover motion-fast"
          >
            Buscar
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink motion-fast inline-flex items-center justify-center"
            aria-label="Fechar busca"
          >
            <X className="h-4 w-4" strokeWidth={2.5} />
          </button>
        </motion.form>
      </motion.div>
    )}
  </AnimatePresence>
);
