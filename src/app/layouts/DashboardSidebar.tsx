import type { LucideIcon } from "lucide-react";
import { LogOut, PanelLeftClose, PanelLeftOpen, Settings as SettingsIcon, User } from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";

import { Logo } from "@/shared/components/Logo.tsx";

export interface DashboardNavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  section?: string;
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
  collapsed?: boolean;
  onToggleCollapse?: () => void;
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
  collapsed = false,
  onToggleCollapse,
  onNavigate,
  onLogout,
}) => {
  const navSections = navItems.reduce<Array<{ title: string; items: DashboardNavItem[] }>>(
    (sections, item) => {
      const title = item.section || "Geral";
      const existing = sections.find((section) => section.title === title);
      if (existing) existing.items.push(item);
      else sections.push({ title, items: [item] });
      return sections;
    },
    []
  );

  return (
    <div className="flex flex-col h-full bg-surface border-r border-line">
      <div
        className={`h-16 border-b border-line flex items-center shrink-0 ${
          collapsed ? "justify-center px-2" : "justify-between px-4"
        }`}
      >
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-3 min-w-0"
          title="ItemHub — Início"
          aria-label="ItemHub — Início"
        >
          <div className="w-9 h-9 rounded-xl bg-surface-muted flex items-center justify-center shrink-0">
            <Logo className="w-6 h-6" />
          </div>
          {!collapsed && (
            <div className="leading-none min-w-0">
              <span className="font-semibold text-base tracking-tight text-ink">Item</span>
              <span className="font-semibold text-base tracking-tight text-primary-text">Hub</span>
              <span className="block text-[10px] font-medium text-ink-muted mt-0.5 truncate">
                Controle de Publicações
              </span>
            </div>
          )}
        </Link>

        {onToggleCollapse && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Recolher menu lateral"
            title="Recolher menu"
            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast shrink-0"
          >
            <PanelLeftClose className="w-4 h-4" strokeWidth={2.5} />
          </button>
        )}
      </div>

      {onToggleCollapse && collapsed && (
        <div className="px-2 pt-3 flex justify-center">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expandir menu lateral"
            title="Expandir menu"
            className="w-10 h-9 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted motion-fast"
          >
            <PanelLeftOpen className="w-4 h-4" strokeWidth={2.5} />
          </button>
        </div>
      )}

      <div className={`flex-1 overflow-y-auto py-4 space-y-6 ${collapsed ? "px-2" : "px-3"}`}>
        <nav className="space-y-5" aria-label="Navegação lateral">
          {navSections.map((section) => (
            <div key={section.title}>
              {!collapsed && (
                <span className="px-3 text-[11px] font-medium text-ink-muted uppercase tracking-wider block mb-2">
                  {section.title}
                </span>
              )}
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activePath === item.path;
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={onNavigate}
                      title={collapsed ? item.label : undefined}
                      aria-label={item.label}
                      aria-current={isActive ? "page" : undefined}
                      className={`relative flex items-center rounded-lg text-[13px] font-medium motion-fast ${
                        collapsed ? "justify-center h-10 px-0" : "gap-3 px-3 py-2"
                      } ${
                        isActive
                          ? "bg-primary/10 text-primary-text font-semibold"
                          : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                      }`}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full bg-primary"
                        />
                      )}
                      <Icon
                        className={`w-4 h-4 shrink-0 ${isActive ? "text-primary-text" : "text-ink-muted"}`}
                        strokeWidth={2}
                      />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {adminItems.length > 0 && (
          <div>
            {!collapsed ? (
              <span className="px-3 text-[11px] font-medium text-ink-muted uppercase tracking-wider block mb-2">
                Administração
              </span>
            ) : (
              <div className="my-2 border-t border-line mx-2" aria-hidden="true" />
            )}
            <nav className="space-y-1" aria-label="Administração">
              {adminItems.map((item) => {
                const Icon = item.icon;
                const isActive = activePath === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    className={`relative flex items-center rounded-lg text-[13px] font-medium motion-fast ${
                      collapsed ? "justify-center h-10 px-0" : "gap-3 px-3 py-2"
                    } ${
                      isActive
                        ? "bg-primary/10 text-primary-text font-semibold"
                        : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r-full bg-primary"
                      />
                    )}
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? "text-primary-text" : "text-ink-muted"}`}
                      strokeWidth={2.5}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                    {item.path === "/admin/approvals" && pendingApprovals > 0 && (
                      <span
                        className={
                          collapsed
                            ? "absolute top-1.5 right-2 w-2 h-2 rounded-full bg-danger-solid"
                            : "ml-auto min-w-5 rounded-full bg-danger-solid px-1.5 py-0.5 text-center text-[10px] font-semibold text-white tabular-nums"
                        }
                      >
                        {collapsed ? "" : pendingApprovals > 99 ? "99+" : pendingApprovals}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      <div
        className={`p-3 border-t border-line bg-surface-muted/40 flex flex-col gap-2 shrink-0 ${collapsed ? "items-center" : ""}`}
      >
        {!collapsed ? (
          <div className="flex items-center justify-between p-2 rounded-xl bg-surface">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary text-white flex items-center justify-center font-semibold text-xs shrink-0 shadow-ih-xs ring-1 ring-black/5">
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
                <User className="w-3.5 h-3.5" strokeWidth={2.5} />
              </Link>
              <Link
                to="/settings"
                onClick={onNavigate}
                className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-lg motion-fast"
                title="Configurações"
                aria-label="Configurações"
              >
                <SettingsIcon className="w-3.5 h-3.5" strokeWidth={2.5} />
              </Link>
            </div>
          </div>
        ) : (
          <Link
            to="/profile"
            onClick={onNavigate}
            title={`${userName} (${userRole})`}
            aria-label="Perfil"
            className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center text-primary-text font-semibold text-xs hover:bg-surface-muted motion-fast"
          >
            {userName[0]?.toUpperCase()}
          </Link>
        )}

        <button
          type="button"
          onClick={onLogout}
          title={collapsed ? "Sair do sistema" : undefined}
          aria-label="Sair do sistema"
          className={`flex items-center justify-center gap-2 bg-danger/10 hover:bg-danger/15 text-danger text-xs font-medium rounded-xl motion-fast ${
            collapsed ? "w-10 h-10 p-0" : "w-full px-3 py-2"
          }`}
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
          {!collapsed && <span>Sair do sistema</span>}
        </button>
      </div>
    </div>
  );
};
