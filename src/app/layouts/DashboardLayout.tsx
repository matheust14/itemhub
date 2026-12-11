import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { can } from "@/core/security";
import { useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { logout } from "@/services/auth.js";
import {
  clearWelcomePending,
  consumeWelcomePending,
  useConfirm,
  useToast,
  WelcomeCard,
} from "@/shared/components";

import { usePendingApprovalNotifications } from "../hooks/usePendingApprovalNotifications.js";
import { DashboardHeader, GlobalSearchDialog } from "./DashboardHeader.js";
import { DashboardSidebar } from "./DashboardSidebar.js";
import { dashboardAdminNavItems, dashboardNavItems, getDashboardBreadcrumb } from "./layoutNavigation.js";
import { MobileBottomNavigation } from "./MobileBottomNavigation.js";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("itemhub-sidebar-collapsed") === "true";
    } catch {
      return false;
    }
  });
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState("");

  const location = useLocation();
  const isDashboard = location.pathname === "/";
  const navigate = useNavigate();
  const { user, role, status } = useAuth();
  const { confirm, dialog } = useConfirm();
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const userRole = role;
  const userName = user?.displayName || user?.email || "Usuário";
  const { showToast } = useToast();
  const { isDesktop, isCompact, isMobile } = useDevice();
  const isAdmin = can(userRole, "approveUsers");
  const pendingApprovals = usePendingApprovalNotifications(isAdmin, user?.uid);

  useEffect(() => {
    if (isDesktop) setIsMobileMenuOpen(false);
  }, [isDesktop]);

  useEffect(() => {
    if (status === "APPROVED" && consumeWelcomePending()) {
      setWelcomeOpen(true);
    }
  }, [status]);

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

  const handleSmartBack = useCallback(() => {
    if (isMobileMenuOpen) {
      setIsMobileMenuOpen(false);
      return;
    }
    if (isBellOpen) {
      setIsBellOpen(false);
      return;
    }
    if (isUserMenuOpen) {
      setIsUserMenuOpen(false);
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
  }, [isMobileMenuOpen, isBellOpen, isUserMenuOpen, navigate]);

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
      setIsUserMenuOpen(false);
      setIsGlobalSearchOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleLogout = async () => {
    const accepted = await confirm({
      title: "Encerrar sessão",
      description: "Deseja encerrar a sessão e sair da sua conta?",
      confirmText: "Sair",
      variant: "primary",
    });
    if (!accepted) return;
    clearWelcomePending();
    setWelcomeOpen(false);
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

  const toggleSidebarCollapse = () => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("itemhub-sidebar-collapsed", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const permittedAdminItems = dashboardAdminNavItems.filter((item) => can(userRole, item.permission));
  const [sectionTitle, pageTitle] = getDashboardBreadcrumb(location.pathname).split(" / ");
  const sidebarProps = {
    activePath: location.pathname,
    navItems: dashboardNavItems,
    adminItems: permittedAdminItems,
    pendingApprovals,
    userName,
    userRole,
    onNavigate: () => setIsMobileMenuOpen(false),
    onLogout: handleLogout,
  };

  return (
    <div
      className={`flex h-dvh w-full overflow-hidden font-sans ${
        isDashboard ? "bg-[#0a0f1f] text-[#e8ecf6]" : "bg-canvas text-ink"
      }`}
      data-theme={isDashboard ? "dark" : undefined}
    >
      {isDesktop && (
        <aside
          className={`${isSidebarCollapsed ? "w-[72px]" : "w-64"} h-full shrink-0 transition-[width] duration-200 ease-out`}
        >
          <DashboardSidebar
            {...sidebarProps}
            collapsed={isSidebarCollapsed}
            onToggleCollapse={toggleSidebarCollapse}
          />
        </aside>
      )}

      <AnimatePresence>
        {isCompact && isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-0 z-50 flex overflow-hidden"
          >
            <div
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-lg"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
              className="relative w-64 max-w-[82vw] h-full shadow-ih-lg"
            >
              <DashboardSidebar {...sidebarProps} />
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Fechar menu"
                className="absolute top-3 -right-12 w-10 h-10 flex items-center justify-center bg-surface text-ink rounded-xl shadow-ih-md"
              >
                <X className="w-4 h-4" strokeWidth={2.5} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex-1 flex flex-col h-full min-w-0 bg-canvas">
        <DashboardHeader
          isCompact={isCompact}
          pathname={location.pathname}
          sectionTitle={sectionTitle}
          pageTitle={pageTitle}
          userName={userName}
          userEmail={user?.email ?? undefined}
          userPhotoUrl={user?.photoURL ?? undefined}
          accountCreatedAt={user?.metadata?.creationTime}
          userRole={userRole}
          isAdmin={isAdmin}
          isBellOpen={isBellOpen}
          onBellOpenChange={(open) => {
            setIsBellOpen(open);
            if (open) setIsUserMenuOpen(false);
          }}
          isUserMenuOpen={isUserMenuOpen}
          onUserMenuOpenChange={(open) => {
            setIsUserMenuOpen(open);
            if (open) setIsBellOpen(false);
          }}
          onLogout={handleLogout}
          onOpenMenu={() => setIsMobileMenuOpen(true)}
          onBack={handleSmartBack}
          onOpenSearch={() => setIsGlobalSearchOpen(true)}
        />

        <main
          className={`flex-1 overflow-y-auto min-w-0 ${isDashboard ? "" : isMobile ? "p-4" : "p-6 lg:p-8"}`}
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
            className={isDashboard ? "w-full" : "max-w-7xl mx-auto"}
          >
            {children}
          </motion.div>
        </main>

        <GlobalSearchDialog
          isOpen={isGlobalSearchOpen}
          value={globalSearch}
          onChange={setGlobalSearch}
          onSubmit={handleGlobalSearch}
          onClose={() => setIsGlobalSearchOpen(false)}
        />

        {isMobile && (
          <MobileBottomNavigation
            activePath={location.pathname}
            onOpenMore={() => setIsMobileMenuOpen(true)}
          />
        )}

        <WelcomeCard
          open={welcomeOpen}
          name={user?.displayName?.trim().split(/\s+/)[0] || user?.email?.split("@")[0] || undefined}
          onClose={() => setWelcomeOpen(false)}
        />
        {dialog}
      </div>
    </div>
  );
};
