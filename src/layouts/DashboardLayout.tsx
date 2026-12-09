import { collection, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Bell,
  Calculator,
  FileText,
  History,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  Settings as SettingsIcon,
  ShieldAlert,
  Tags,
  User,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { db } from "@/core/firebase";
import { can } from "@/core/security";
import { ThemeToggle, useConfirm, useToast } from "@/shared/components";
import type { Notification } from "@/shared/types";

import { Logo } from "../components/Logo.js";
import { useDevice } from "../device/DeviceContext.js";
import { useAuth } from "../hooks/useAuth.js";
import { useSyncStatus } from "../hooks/useSyncStatus.js";
import { coreStore } from "../services/api.js";
import { logout } from "../services/auth.js";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  const [notificationsError, setNotificationsError] = useState("");
  const [notificationsRetry, setNotificationsRetry] = useState(0);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");
  const [pendingApprovals, setPendingApprovals] = useState(0);

  const location = useLocation();
  const navigate = useNavigate();
  const { user, role } = useAuth();
  const userRole = role;
  const userName = user?.displayName || user?.email || "Usuário";
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const { isDesktop, isCompact, isMobile } = useDevice();
  const syncStatus = useSyncStatus();
  const isAdmin = can(userRole, "approveUsers");
  const syncStatusLabel =
    syncStatus === "offline"
      ? "Sem conexão de rede."
      : syncStatus === "syncing"
        ? "Há alterações aguardando confirmação do servidor."
        : "Conectado; sem operações pendentes.";

  useEffect(() => {
    if (isDesktop) setIsMobileMenuOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (!isMobile) return;
    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (
        !(target instanceof HTMLElement) ||
        !target.matches("input, textarea, select, [contenteditable='true']")
      )
        return;
      window.setTimeout(() => {
        if (document.activeElement !== target) return;
        target.scrollIntoView({
          block: "center",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
        });
      }, 250);
    };
    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [isMobile]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (isBellOpen && !target.closest(".notification-container")) {
        setIsBellOpen(false);
      }
    };

    if (isBellOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isBellOpen]);

  useEffect(() => {
    setNotificationsLoading(true);
    setNotificationsError("");
    return coreStore.subscribeNotifications(
      (list) => {
        setNotifications(list);
        setNotificationsLoading(false);
      },
      isAdmin,
      (error) => {
        console.error("Não foi possível acompanhar notificações:", error);
        setNotificationsError("Não foi possível carregar as notificações.");
        setNotificationsLoading(false);
      }
    );
  }, [isAdmin, notificationsRetry]);

  useEffect(() => {
    if (!isAdmin || !user) {
      setPendingApprovals(0);
      return;
    }

    const seenKey = `itemhub:seen-access-requests:${user.uid}`;
    let seen = new Set<string>();
    try {
      const saved = sessionStorage.getItem(seenKey);
      if (saved) seen = new Set(JSON.parse(saved) as string[]);
    } catch (error) {
      console.warn("Não foi possível restaurar as solicitações já vistas:", error);
    }
    let initialized = false;
    const originalTitle = document.title;
    const requestsQuery = query(
      collection(db, "accessRequests"),
      where("status", "==", "PENDING"),
      orderBy("requestedAt", "desc"),
      limit(50)
    );
    const unsubscribe = onSnapshot(
      requestsQuery,
      (snapshot) => {
        setPendingApprovals(snapshot.size);
        if (!initialized) {
          snapshot.docs.forEach((entry) => seen.add(entry.id));
          initialized = true;
        } else {
          snapshot.docChanges().forEach((change) => {
            if (change.type !== "added" || seen.has(change.doc.id)) return;
            seen.add(change.doc.id);
            const name = String(change.doc.data().displayName || "Uma pessoa");
            showToast(`${name} pediu acesso ao ItemHub`, "info", {
              label: "Revisar",
              onClick: () => navigate("/admin/approvals"),
            });
          });
        }
        try {
          sessionStorage.setItem(seenKey, JSON.stringify(Array.from(seen).slice(-200)));
        } catch (error) {
          console.warn("Não foi possível salvar as solicitações já vistas:", error);
        }
        document.title = snapshot.size > 0 ? `(${snapshot.size}) ItemHub` : originalTitle;
      },
      (error) => {
        console.error("Não foi possível acompanhar as solicitações de acesso:", error);
      }
    );

    return () => {
      unsubscribe();
      document.title = originalTitle;
    };
  }, [isAdmin, user, showToast, navigate]);

  const handleSmartBack = useCallback(() => {
    if (isMobileMenuOpen) {
      setIsMobileMenuOpen(false);
      return;
    }
    if (isBellOpen) {
      setIsBellOpen(false);
      return;
    }

    const hasOpenModal = document.querySelector(".fixed.inset-0.z-50") !== null;
    if (hasOpenModal) {
      window.dispatchEvent(new CustomEvent("close-active-modal"));
      return;
    }

    if (window.history.length > 2) {
      navigate(-1);
    } else {
      navigate("/");
    }
  }, [isMobileMenuOpen, isBellOpen, navigate]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsGlobalSearchOpen(true);
        setIsBellOpen(false);
        return;
      }
      if (event.key !== "Escape") return;
      setIsMobileMenuOpen(false);
      setIsBellOpen(false);
      setIsGlobalSearchOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleLogout = async () => {
    try {
      await logout();
      navigate("/login");
    } catch (error) {
      console.error("Falha ao encerrar sessão:", error);
      showToast("Não foi possível encerrar a sessão. Tente novamente.", "error");
    }
  };

  const handleGlobalSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const q = globalSearch.trim();
    if (!q) return;
    navigate(`/items?q=${encodeURIComponent(q)}`);
    setIsGlobalSearchOpen(false);
    setGlobalSearch("");
  };

  const navItems = [
    { label: "Dashboard", path: "/", icon: LayoutDashboard },
    { label: "Publicações", path: "/items", icon: Package },
    { label: "Categorias", path: "/categories", icon: Tags },
    { label: "Estantes", path: "/locations", icon: MapPin },
    { label: "Movimentações", path: "/movements", icon: History },
    { label: "Calculadora", path: "/calculator", icon: Calculator },
    { label: "Relatórios", path: "/reports", icon: FileText },
  ];

  const mobileTabs = [
    { label: "Início", path: "/", icon: LayoutDashboard },
    { label: "Itens", path: "/items", icon: Package },
    { label: "Estoque", path: "/movements", icon: History },
    { label: "Calc.", path: "/calculator", icon: Calculator },
  ];

  const adminItems = [
    { label: "Aprovações", path: "/admin/approvals", icon: UserCheck, permission: "approveUsers" as const },
    {
      label: "Usuários e permissões",
      path: "/admin/users",
      icon: Users,
      permission: "managePermissions" as const,
    },
    { label: "Auditoria & Logs", path: "/admin/logs", icon: ShieldAlert, permission: "viewAudit" as const },
  ];
  const permittedAdminItems = adminItems.filter((item) => can(userRole, item.permission));

  const getBreadcrumb = () => {
    if (location.pathname === "/") return "Dashboard / Visão Geral";
    if (location.pathname === "/items") return "Publicações / Acervo Geral";
    if (location.pathname === "/categories") return "Categorias / Organização";
    if (location.pathname === "/locations") return "Estantes / Localização Física";
    if (location.pathname === "/movements") return "Movimentações / Livro de Registro";
    if (location.pathname === "/calculator") return "Calculadora / Auxiliar";
    if (location.pathname === "/reports") return "Relatórios / Inventário & PDF";
    if (location.pathname === "/admin/logs") return "Administração / Trilha de Auditoria";
    if (location.pathname === "/admin/users") return "Administração / Usuários e Permissões";
    if (location.pathname === "/admin/approvals") return "Administração / Aprovação de Acessos";
    if (location.pathname === "/profile") return "Conta / Perfil";
    if (location.pathname === "/settings") return "Configurações / Preferências";
    return "Publicações / Detalhes";
  };

  const handleMarkAllRead = async () => {
    try {
      await coreStore.markAllNotificationsAsRead();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível marcar como lidas.", "error");
    }
  };

  const handleClearNotifications = async () => {
    const accepted = await confirm({
      title: "Limpar notificações",
      description: "As notificações compartilhadas serão removidas para todos os usuários.",
      confirmText: "Limpar notificações",
      variant: "danger",
      onConfirm: () => coreStore.clearNotifications(),
    });
    if (accepted) showToast("Notificações removidas.", "success");
  };

  const [sectionTitle, pageTitle] = getBreadcrumb().split(" / ");

  const SidebarContent = () => (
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
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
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

        {permittedAdminItems.length > 0 && (
          <div>
            <span className="px-3 text-[11px] font-semibold text-ink-muted uppercase tracking-wider block mb-2">
              Administração
            </span>
            <nav className="space-y-1" aria-label="Administração">
              {permittedAdminItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-medium motion-fast ${
                      isActive
                        ? "bg-primary/10 text-primary-text font-semibold"
                        : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${isActive ? "text-primary-text" : "text-ink-muted"}`}
                    />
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
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-1.5 text-ink-muted hover:text-ink hover:bg-surface-muted rounded-lg motion-fast"
              title="Perfil"
              aria-label="Perfil"
            >
              <User className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/settings"
              onClick={() => setIsMobileMenuOpen(false)}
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
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-danger/10 hover:bg-danger/15 text-danger text-xs font-medium rounded-xl motion-fast border border-danger/20"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sair do sistema
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-canvas text-ink font-sans">
      {isDesktop && (
        <aside className="w-64 h-full shrink-0">
          <SidebarContent />
        </aside>
      )}

      <AnimatePresence>
        {isCompact && isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex overflow-hidden"
          >
            <div
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative w-64 max-w-[82vw] h-full shadow-ih-lg"
            >
              <SidebarContent />
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className="absolute top-3 -right-12 w-10 h-10 flex items-center justify-center bg-surface text-ink rounded-xl border border-line shadow-ih-md"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col h-full min-w-0 bg-canvas">
        <header className="h-16 border-b border-line bg-surface/90 backdrop-blur-md px-4 sm:px-6 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {isCompact && (
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                className="w-10 h-10 inline-flex items-center justify-center bg-surface-muted hover:bg-surface-subtle rounded-xl text-ink border border-line motion-fast shrink-0"
                aria-label="Abrir menu"
              >
                <Menu className="w-4 h-4" />
              </button>
            )}

            {location.pathname !== "/" && (
              <button
                type="button"
                onClick={handleSmartBack}
                className="w-9 h-9 bg-surface hover:bg-surface-muted text-ink-secondary hover:text-ink rounded-xl border border-line motion-fast flex items-center justify-center shrink-0"
                title="Voltar para a tela anterior"
                aria-label="Voltar"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}

            <div className="flex flex-col min-w-0">
              <span className="text-[11px] text-ink-muted font-medium truncate">{sectionTitle}</span>
              <h2 className="font-display text-sm font-semibold text-ink truncate">
                {pageTitle || "Plataforma"}
              </h2>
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
                <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              ) : syncStatus === "syncing" ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Wifi className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {syncStatus === "offline"
                  ? "Offline"
                  : syncStatus === "syncing"
                    ? "Sincronizando"
                    : "Sincronizado"}
              </span>
            </span>

            <button
              type="button"
              onClick={() => setIsGlobalSearchOpen(true)}
              className="h-9 px-2.5 sm:px-3 bg-surface hover:bg-surface-muted rounded-xl motion-fast text-ink-secondary hover:text-ink border border-line inline-flex items-center gap-2"
              aria-label="Buscar itens"
              title="Buscar (Ctrl+K)"
            >
              <Search className="w-4 h-4" />
              <kbd className="hidden lg:inline-block text-[10px] font-mono text-ink-muted bg-surface-muted px-1.5 py-0.5 rounded border border-line">
                Ctrl K
              </kbd>
            </button>

            <ThemeToggle compact />

            <div className="relative notification-container">
              <button
                type="button"
                onClick={() => setIsBellOpen(!isBellOpen)}
                aria-label="Notificações"
                aria-expanded={isBellOpen}
                className="w-9 h-9 bg-surface hover:bg-surface-muted rounded-xl relative motion-fast text-ink-secondary hover:text-ink border border-line inline-flex items-center justify-center"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-danger-solid ring-2 ring-surface" />
                )}
              </button>

              <AnimatePresence>
                {isBellOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.18 }}
                    className="absolute right-0 mt-2.5 w-[calc(100vw-2rem)] max-w-80 bg-surface-elevated border border-line rounded-2xl shadow-ih-lg z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-line bg-surface-muted/50 flex justify-between items-center">
                      <span className="text-xs font-semibold text-ink">Notificações ({unreadCount})</span>
                      <div className="flex gap-3">
                        {notifications.length > 0 && (
                          <>
                            <button
                              type="button"
                              onClick={handleMarkAllRead}
                              className="text-[11px] font-medium text-primary-text hover:underline"
                            >
                              Marcar lidas
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={handleClearNotifications}
                                className="text-[11px] font-medium text-danger hover:underline"
                              >
                                Limpar
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-line">
                      {notificationsLoading ? (
                        <div className="space-y-3 p-4" aria-label="Carregando notificações">
                          <div className="ih-skeleton h-3 w-2/3 rounded" />
                          <div className="ih-skeleton h-3 w-full rounded" />
                          <div className="ih-skeleton h-3 w-4/5 rounded" />
                        </div>
                      ) : notificationsError ? (
                        <div className="p-4 text-center text-xs text-danger" role="alert">
                          <p>{notificationsError}</p>
                          <button
                            type="button"
                            className="mt-2 font-semibold underline"
                            onClick={() => setNotificationsRetry((value) => value + 1)}
                          >
                            Tentar novamente
                          </button>
                        </div>
                      ) : notifications.length === 0 ? (
                        <div className="p-6 text-center text-xs text-ink-muted">
                          Nenhuma notificação no momento.
                        </div>
                      ) : (
                        notifications.map((n) => {
                          const isCritical = n.type === "CRITICAL";
                          const isWarning = n.type === "WARNING";

                          let bgColor = "bg-transparent";
                          let titleColor = "text-ink";
                          let textColor = "text-ink-secondary";

                          if (!n.isRead) {
                            if (isCritical) {
                              bgColor = "bg-danger/5";
                              titleColor = "text-danger";
                            } else if (isWarning) {
                              bgColor = "bg-warning/5";
                              titleColor = "text-warning";
                            } else {
                              bgColor = "bg-primary/5";
                            }
                          }

                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                if (n.audience === "ADMIN") {
                                  navigate("/admin/approvals");
                                  setIsBellOpen(false);
                                }
                              }}
                              className={`block w-full p-3.5 text-left text-xs motion-fast ${bgColor} ${n.audience === "ADMIN" ? "hover:bg-surface-muted" : ""}`}
                            >
                              <p className={`font-semibold mb-0.5 ${titleColor}`}>{n.title}</p>
                              <p className={`leading-relaxed text-xs ${textColor}`}>{n.message}</p>
                              {n.audience === "ADMIN" && (
                                <span className="mt-1.5 inline-block text-[11px] font-medium text-primary-text">
                                  Revisar solicitações →
                                </span>
                              )}
                            </button>
                          );
                        })
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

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

        <main className={`flex-1 overflow-y-auto min-w-0 ${isMobile ? "p-4" : "p-6 lg:p-8"}`}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-7xl mx-auto"
          >
            {children}
          </motion.div>
        </main>

        <AnimatePresence>
          {isGlobalSearchOpen && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              className="fixed inset-0 z-[60] flex items-start justify-center bg-slate-950/60 backdrop-blur-[2px] p-4 pt-[15vh]"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setIsGlobalSearchOpen(false);
              }}
            >
              <motion.form
                role="dialog"
                aria-modal="true"
                aria-label="Busca global de itens"
                onSubmit={handleGlobalSearch}
                initial={{ opacity: 0, y: -10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.98 }}
                transition={{ duration: 0.18 }}
                className="flex w-full max-w-xl items-center gap-3 rounded-2xl border border-line bg-surface p-2.5 shadow-ih-lg"
              >
                <Search className="ml-2 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                <input
                  autoFocus
                  value={globalSearch}
                  onChange={(event) => setGlobalSearch(event.target.value)}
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
                  onClick={() => setIsGlobalSearchOpen(false)}
                  className="min-h-10 min-w-10 rounded-xl text-ink-muted hover:bg-surface-muted hover:text-ink motion-fast inline-flex items-center justify-center"
                  aria-label="Fechar busca"
                >
                  <X className="h-4 w-4" />
                </button>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>

        {isMobile && (
          <nav
            aria-label="Navegação principal"
            className="shrink-0 border-t border-line bg-surface/95 backdrop-blur-md grid grid-cols-5"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            {mobileTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = location.pathname === tab.path;
              return (
                <Link
                  key={tab.path}
                  to={tab.path}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium motion-fast ${
                    isActive ? "text-primary-text" : "text-ink-muted active:text-ink"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span>{tab.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium text-ink-muted active:text-ink motion-fast"
            >
              <Menu className="w-5 h-5" />
              <span>Mais</span>
            </button>
          </nav>
        )}
      </div>
      {dialog}
    </div>
  );
};
