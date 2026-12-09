import type { LucideIcon } from "lucide-react";
import { LogOut, Settings as SettingsIcon, User } from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";

import { Logo } from "@/components/Logo.js";

export interface DashboardNavItem {
  label: string;
  path: string;
  icon: LucideIcon;
}

export interface DashboardAdminNavItem extends DashboardNavItem {
  permission: "approveUsers" | "managePermissions" | "viewAudit";
}

interface DashboardSidebarProps {
  activePath: string;
  navItems: DashboardNavItem[];
  adminItems: DashboardAdminNavItem[];
  pendingApprovals: number;
  userName: string;
  userRole: string;
  onNavigate: () => void;
  onLogout: () => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  activePath,
  navItems,
  adminItems,
  pendingApprovals,
  userName,
  userRole,
  onNavigate,
  onLogout,
}) => (
  <div className="flex flex-col h-full bg-surface border-r border-line">
    <div className="h-16 px-5 border-b border-line flex items-center gap-3 shrink-0">
      <div className="w-9 h-9 rounded-xl bg-surface-muted border border-line flex items-center justify-center shrink-0">
        <Logo className="w-6 h-6" />
      </div>
      <div className="leading-none">
        <span className="font-display font-bold text-base tracking-tight text-ink">Item</span>
        <span className="font-display font-bold text-base tracking-tight text-primary-text">Hub</span>
        <span className="block text-[10px] font-medium text-ink-muted mt-0.5">Controle de Publicações</span>
      </div>
    </div>

    <div className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
      <div>
        <span className="px-3 text-[11px] font-semibold text-ink-muted uppercase tracking-wider block mb-2">
          Menu Geral
        </span>
        <nav className="space-y-1" aria-label="Navegação lateral">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePath === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                onClick={onNavigate}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium motion-fast ${
                  isActive
                    ? "bg-primary/10 text-primary-text font-semibold"
                    : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-primary-text" : "text-ink-muted"}`} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {adminItems.length > 0 && (
        <div>
          <span className="px-3 text-[11px] font-semibold text-ink-muted uppercase tracking-wider block mb-2">
            Administração
          </span>
          <nav className="space-y-1" aria-label="Administração">
            {adminItems.map((item) => {
              const Icon = item.icon;
              const isActive = activePath === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={onNavigate}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium motion-fast ${
                    isActive
                      ? "bg-primary/10 text-primary-text font-semibold"
                      : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-primary-text" : "text-ink-muted"}`} />
                  <span className="truncate">{item.label}</span>
                  {item.path === "/admin/approvals" && pendingApprovals > 0 && (
                    <span className="ml-auto min-w-5 rounded-full bg-danger-solid px-1.5 py-0.5 text-center text-[10px] font-bold text-white tabular-nums">
                      {pendingApprovals > 99 ? "99+" : pendingApprovals}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </div>

    <div className="p-3 border-t border-line bg-surface-muted/40 flex flex-col gap-2 shrink-0">
      <div className="flex items-center justify-between p-2 rounded-xl bg-surface border border-line">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary-text flex items-center justify-center font-display font-bold text-xs shrink-0">
            {userName[0]?.toUpperCase()}
          </div>
          <div className="min-w-0">
            <span className="text-xs font-semibold text-ink block truncate">{userName}</span>
            <span className="text-[10px] text-ink-muted block uppercase tracking-wide">{userRole}</span>
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <Link
            to="/profile"
            onClick={onNavigate}
            className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-lg motion-fast"
            title="Perfil"
            aria-label="Perfil"
          >
            <User className="w-3.5 h-3.5" />
          </Link>
          <Link
            to="/settings"
            onClick={onNavigate}
            className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-lg motion-fast"
            title="Configurações"
            aria-label="Configurações"
          >
            <SettingsIcon className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
      <button
        type="button"
        onClick={onLogout}
        className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-danger/10 hover:bg-danger/15 text-danger text-xs font-medium rounded-xl motion-fast border border-danger/20"
      >
        <LogOut className="w-3.5 h-3.5" />
        Sair do sistema
      </button>
    </div>
  </div>
);
