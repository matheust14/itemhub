import React, { useState, useEffect, useCallback } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { coreStore, Notification } from "../services/api.js";
import { Logo } from "../components/Logo.js";
import { useAuth } from "../hooks/useAuth.js";
import { useDevice } from "../device/DeviceContext.js";
import { logout } from "../services/auth.js";
import { useConfirm, useToast } from "../components/UI.js";
import { useSyncStatus } from "../hooks/useSyncStatus.js";
import {
  LayoutDashboard,
  Package,
  Tags,
  MapPin,
  History,
  Calculator,
  FileText,
  ShieldAlert,
  Bell,
  LogOut,
  Menu,
  X,
  User,
  Settings as SettingsIcon,
  ArrowLeft,
  Users,
  Search,
  UserCheck,
  Wifi,
  WifiOff,
  Loader2
} from "lucide-react";
import { collection, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "../firebase/config.js";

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
  const isAdmin = userRole === "ADMIN" || userRole === "SUPER_ADMIN";
  const syncStatusLabel = syncStatus === "offline"
    ? "Sem conexão de rede."
    : syncStatus === "syncing"
      ? "Há alterações aguardando confirmação do servidor."
      : "Conectado; sem operações pendentes.";

  // Ao crescer a janela até o layout desktop, o menu lateral deslizante deve fechar.
  useEffect(() => {
    if (isDesktop) setIsMobileMenuOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (!isMobile) return;
    const handleFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)
        || !target.matches("input, textarea, select, [contenteditable='true']")) return;
      window.setTimeout(() => {
        if (document.activeElement !== target) return;
        target.scrollIntoView({
          block: "center",
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
        });
      }, 250);
    };
    document.addEventListener("focusin", handleFocusIn);
    return () => document.removeEventListener("focusin", handleFocusIn);
  }, [isMobile]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (isBellOpen && !target.closest('.notification-container')) {
        setIsBellOpen(false);
      }
    };

    if (isBellOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    } else {
      document.removeEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isBellOpen]);

  useEffect(() => {
    // Firestore em tempo real (substitui o polling de 5 s da API antiga).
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
    const unsubscribe = onSnapshot(requestsQuery, (snapshot) => {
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
            onClick: () => navigate("/admin/approvals")
          });
        });
      }
      try {
        sessionStorage.setItem(seenKey, JSON.stringify(Array.from(seen).slice(-200)));
      } catch (error) {
        console.warn("Não foi possível salvar as solicitações já vistas:", error);
      }
      document.title = snapshot.size > 0 ? `(${snapshot.size}) ItemHub` : originalTitle;
    }, (error) => {
      console.error("Não foi possível acompanhar as solicitações de acesso:", error);
    });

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

    // Verificar se existe algum modal visível para fechar antes de sair da página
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

  const unreadCount = notifications.filter(n => !n.isRead).length;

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
    const query = globalSearch.trim();
    if (!query) return;
    navigate(`/items?q=${encodeURIComponent(query)}`);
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

  // Atalhos da barra inferior (somente celular); o restante fica no menu "Mais".
  const mobileTabs = [
    { label: "Início", path: "/", icon: LayoutDashboard },
    { label: "Itens", path: "/items", icon: Package },
    { label: "Estoque", path: "/movements", icon: History },
    { label: "Calc.", path: "/calculator", icon: Calculator },
  ];

  const adminItems = [
    { label: "Aprovações", path: "/admin/approvals", icon: UserCheck },
    { label: "Usuários e permissões", path: "/admin/users", icon: Users },
    { label: "Auditoria & Logs", path: "/admin/logs", icon: ShieldAlert },
  ];

  const getBreadcrumb = () => {
    if (location.pathname === "/") return "Dashboard / Visão Geral";
    if (location.pathname === "/items") return "Publicações / Gerenciador Geral";
    if (location.pathname === "/categories") return "Categorias / Organização Teocrática";
    if (location.pathname === "/locations") return "Estantes / Localização Física";
    if (location.pathname === "/movements") return "Movimentações / Registro de Saídas";
    if (location.pathname === "/calculator") return "Calculadora / Auxiliar";
    if (location.pathname === "/reports") return "Relatórios / Inventário PDF";
    if (location.pathname === "/admin/logs") return "Administração / Registros do Sistema";
    if (location.pathname === "/admin/users") return "Administração / Usuários e Permissões";
    if (location.pathname === "/admin/approvals") return "Administração / Aprovação de acessos";
    if (location.pathname === "/profile") return "Usuário / Perfil";
    if (location.pathname === "/settings") return "Configurações / Opções";
    return "ItemHub / Detalhes";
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
      onConfirm: () => coreStore.clearNotifications()
    });
    if (accepted) showToast("Notificações removidas.", "success");
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-dark-800 border-r border-dark-700/80">
      <div className="p-6 border-b border-dark-700 flex items-center gap-3">
        <div className="w-11 h-11 rounded-lg bg-dark-700 flex items-center justify-center shadow-lg shadow-primary-500/20">
          <Logo className="w-11 h-11" />
        </div>
        <div>
          <span className="font-extrabold text-xl tracking-wider text-white">ITEM</span>
          <span className="font-extrabold text-xl tracking-wider text-primary-500">HUB</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6 space-y-7">
        <div>
          <span className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-3">Menu Geral</span>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-primary-500/10 text-accent-blue border border-primary-500/20' : 'text-gray-400 hover:bg-dark-700 hover:text-white'}`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? 'text-accent-blue' : 'text-gray-400'}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        {(userRole === "ADMIN" || userRole === "SUPER_ADMIN") && (
          <div>
            <span className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-3">Administração</span>
            <nav className="space-y-1">
              {adminItems.map((item) => {
                const Icon = item.icon;
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-primary-500/10 text-accent-blue border border-primary-500/20' : 'text-gray-400 hover:bg-dark-700 hover:text-white'}`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                    {item.path === "/admin/approvals" && pendingApprovals > 0 && (
                      <span className="ml-auto min-w-5 rounded-full bg-red-500 px-1.5 py-0.5 text-center text-[10px] font-bold text-white">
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

      <div className="p-4 border-t border-dark-700 bg-dark-900/30 flex flex-col gap-2">
        <div className="flex items-center justify-between p-2 rounded-lg bg-dark-900/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-dark-600 flex items-center justify-center text-primary-500 font-bold text-sm">
              {userName[0]}
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-gray-200 block truncate max-w-[120px]">{userName}</span>
              <span className="text-[10px] text-gray-500 block uppercase font-mono">{userRole}</span>
            </div>
          </div>
          <div className="flex items-center gap-0.5">
            <Link to="/profile" className="p-1 text-gray-400 hover:text-white rounded"><User className="w-3.5 h-3.5" /></Link>
            <Link to="/settings" className="p-1 text-gray-400 hover:text-white rounded"><SettingsIcon className="w-3.5 h-3.5" /></Link>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 text-xs font-semibold rounded-lg transition-colors border border-red-500/10"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sair do Sistema
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-dark-900 text-white font-sans">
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
            className="fixed inset-0 z-50 flex overflow-hidden"
          >
            <div
              className="fixed inset-0 bg-black/70"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 200 }}
              className="relative w-64 max-w-sm h-full"
            >
              <SidebarContent />
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="absolute top-4 right-[-44px] p-2 bg-dark-800 text-white rounded-lg border border-dark-700 shadow-xl"
              >
                <X className="w-5 h-5" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col h-full min-w-0 bg-[#050812]">
        <header className="h-16 border-b border-dark-700/80 bg-dark-800 px-4 sm:px-6 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            {isCompact && (
              <button
                onClick={() => setIsMobileMenuOpen(true)}
                className="p-2 bg-dark-700 hover:bg-dark-600 rounded-lg text-white transition-colors"
                aria-label="Abrir menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}

            {/* BOTÃO VOLTAR GLOBAL INTELIGENTE */}
            {location.pathname !== "/" && (
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                onClick={handleSmartBack}
                className="p-2.5 bg-dark-700/70 hover:bg-dark-700 text-gray-300 hover:text-white rounded-xl border border-dark-600/60 transition-all shadow-md flex items-center justify-center shrink-0"
                title="Voltar para a tela anterior"
                aria-label="Voltar"
              >
                <ArrowLeft className="w-4 h-4" />
              </motion.button>
            )}

            <div className="flex flex-col">
              <span className="text-xs text-gray-500 font-medium font-mono uppercase tracking-wider">{getBreadcrumb().split(" / ")[0]}</span>
              <h2 className="text-sm font-semibold text-gray-200">{getBreadcrumb().split(" / ")[1] || "Plataforma"}</h2>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span
              role="status"
              aria-live="polite"
              aria-label={syncStatusLabel}
              title={syncStatusLabel}
              className={`inline-flex items-center gap-1.5 text-[10px] font-medium ${
                syncStatus === "offline" ? "text-yellow-300" : syncStatus === "syncing" ? "text-blue-300" : "text-green-300"
              }`}
            >
              {syncStatus === "offline"
                ? <WifiOff className="h-4 w-4" aria-hidden="true" />
                : syncStatus === "syncing"
                  ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  : <Wifi className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden sm:inline">
                {syncStatus === "offline" ? "Offline" : syncStatus === "syncing" ? "Sincronizando" : "Sincronizado"}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setIsGlobalSearchOpen(true)}
              className="p-2.5 bg-dark-700/50 hover:bg-dark-700 rounded-xl transition-all text-gray-300 hover:text-white border border-dark-600/50"
              aria-label="Buscar itens"
              title="Buscar (Ctrl+K)"
            >
              <Search className="w-4 h-4" />
            </button>
            <div className="relative notification-container">
              <button
                onClick={() => setIsBellOpen(!isBellOpen)}
                className="p-2.5 bg-dark-700/50 hover:bg-dark-700 rounded-xl relative transition-all text-gray-300 hover:text-white border border-dark-600/50"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                )}
              </button>

              <AnimatePresence>
                {isBellOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.98 }}
                    transition={{ duration: 0.2 }}
                    className="absolute right-0 mt-3 w-[calc(100vw-2rem)] max-w-80 bg-dark-800 border border-dark-700 rounded-xl shadow-2xl z-50 overflow-hidden"
                  >
                  <div className="p-3 border-b border-dark-700 bg-dark-900/50 flex justify-between items-center">
                    <span className="text-xs font-bold text-gray-200">Alertas Ativos ({unreadCount})</span>
                    <div className="flex gap-2">
                      {notifications.length > 0 && (
                        <>
                          <button onClick={handleMarkAllRead} className="text-[10px] text-primary-500 hover:underline">Marcar lidas</button>
                          <button onClick={handleClearNotifications} className="text-[10px] text-red-500 hover:underline">Limpar tudo</button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="max-h-64 overflow-y-auto divide-y divide-dark-700/60">
                    {notificationsLoading ? (
                      <div className="space-y-3 p-4" aria-label="Carregando notificações">
                        <div className="h-3 w-2/3 animate-pulse rounded bg-dark-700" />
                        <div className="h-3 w-full animate-pulse rounded bg-dark-700" />
                        <div className="h-3 w-4/5 animate-pulse rounded bg-dark-700" />
                      </div>
                    ) : notificationsError ? (
                      <div className="p-4 text-center text-xs text-red-300" role="alert">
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
                      <div className="p-6 text-center text-xs text-gray-500">Nenhuma notificação importante no momento.</div>
                    ) : (
                      notifications.map(n => {
                        const isCritical = n.type === 'CRITICAL';
                        const isWarning = n.type === 'WARNING';

                        let bgColor = "bg-transparent";
                        let textColor = "text-gray-400";
                        let titleColor = "text-gray-200";

                        if (!n.isRead) {
                          if (isCritical) {
                            bgColor = "bg-red-500/10";
                            titleColor = "text-red-400";
                            textColor = "text-red-300/70";
                          } else if (isWarning) {
                            bgColor = "bg-yellow-500/10";
                            titleColor = "text-yellow-400";
                            textColor = "text-yellow-300/70";
                          } else {
                            bgColor = "bg-primary-500/5";
                            titleColor = "text-gray-100";
                            textColor = "text-gray-300";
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
                            className={`block w-full p-3 text-left text-xs transition-colors ${bgColor} ${n.audience === "ADMIN" ? "hover:bg-dark-700" : ""}`}
                          >
                            <p className={`font-bold mb-0.5 ${titleColor}`}>{n.title}</p>
                            <p className={`leading-relaxed text-[11px] ${textColor}`}>{n.message}</p>
                            {n.audience === "ADMIN" && <span className="mt-1 inline-block text-[10px] font-semibold text-primary-400">Revisar solicitações →</span>}
                          </button>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
            </div>

            <div className="w-px h-6 bg-dark-700 hidden sm:block" />

            <div className="hidden sm:flex items-center gap-3">
              <div className="text-right">
                <span className="text-xs font-semibold text-gray-200 block leading-none mb-1">{userName}</span>
                <span className="text-[10px] text-gray-500 font-mono tracking-wider">SESSÃO ATIVA</span>
              </div>
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-primary-600 to-accent-blue flex items-center justify-center text-white font-bold shadow-lg shadow-primary-500/10">
                {userName[0]}
              </div>
            </div>
          </div>
        </header>

        <main className={`flex-1 overflow-y-auto min-w-0 ${isMobile ? "p-4" : "p-6"}`}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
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
              className="fixed inset-0 z-[60] flex items-start justify-center bg-black/75 p-4 pt-[15vh]"
              onMouseDown={(event) => {
              if (event.target === event.currentTarget) setIsGlobalSearchOpen(false);
              }}
            >
              <motion.form
                role="dialog"
                aria-modal="true"
                aria-label="Busca global de itens"
                onSubmit={handleGlobalSearch}
                initial={{ opacity: 0, y: -12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.98 }}
                className="flex w-full max-w-xl items-center gap-3 rounded-2xl border border-dark-600 bg-dark-800 p-3 shadow-2xl"
              >
                <Search className="ml-2 h-5 w-5 shrink-0 text-gray-400" aria-hidden="true" />
                <input
                  autoFocus
                  value={globalSearch}
                  onChange={(event) => setGlobalSearch(event.target.value)}
                  placeholder="Buscar publicações por nome..."
                  aria-label="Buscar publicações por nome"
                  className="min-w-0 flex-1 bg-transparent px-1 py-3 text-sm text-white outline-none placeholder:text-gray-500"
                />
                <button type="submit" className="min-h-11 rounded-xl bg-primary-600 px-4 text-sm font-semibold text-white hover:bg-primary-500">
                  Buscar
                </button>
                <button type="button" onClick={() => setIsGlobalSearchOpen(false)} className="min-h-11 min-w-11 rounded-xl text-gray-400 hover:bg-dark-700 hover:text-white" aria-label="Fechar busca">
                  <X className="mx-auto h-4 w-4" />
                </button>
              </motion.form>
            </motion.div>
          )}
        </AnimatePresence>

        {isMobile && (
          <nav
            aria-label="Navegação principal"
            className="shrink-0 border-t border-dark-700/80 bg-dark-800 grid grid-cols-5"
            style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
          >
            {mobileTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = location.pathname === tab.path;
              return (
                <Link
                  key={tab.path}
                  to={tab.path}
                  className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium transition-colors ${isActive ? "text-accent-blue" : "text-gray-400 active:text-white"}`}
                >
                  <Icon className="w-5 h-5" />
                  {tab.label}
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-medium text-gray-400 active:text-white transition-colors"
            >
              <Menu className="w-5 h-5" />
              Mais
            </button>
          </nav>
        )}
      </div>
      {dialog}
    </div>
  );
};
