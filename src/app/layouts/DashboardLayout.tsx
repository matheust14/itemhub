import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import React, { useCallback, useEffect, useRef, useState } from "react";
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
import { DashboardHeader } from "./DashboardHeader.js";
import { DashboardSidebar } from "./DashboardSidebar.js";
import { GlobalSearchDialog } from "./GlobalSearchDialog.js";
import { dashboardAdminNavItems, dashboardNavItems, getDashboardBreadcrumb } from "./layoutNavigation.js";
import { MobileBottomNavigation } from "./MobileBottomNavigation.js";
import { SidebarEdgeHandle } from "./SidebarEdgeHandle.js";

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
  const mobileMenuPanelRef = useRef<HTMLDivElement>(null);
  const reduceMotion = useReducedMotion();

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

  // Foco entra no painel ao abrir e retorna ao elemento que abriu ao fechar.
  useEffect(() => {
    if (!isMobileMenuOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    mobileMenuPanelRef.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [isMobileMenuOpen]);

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
        setIsGlobalSearchOpen((open) => !open);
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
          className={`relative ${isSidebarCollapsed ? "w-[72px]" : "w-64"} h-full shrink-0 transition-[width] duration-200 ease-out`}
        >
          <DashboardSidebar
            {...sidebarProps}
            collapsed={isSidebarCollapsed}
            onToggleCollapse={toggleSidebarCollapse}
          />
          <SidebarEdgeHandle
            variant="desktop"
            collapsed={isSidebarCollapsed}
            onClick={toggleSidebarCollapse}
          />
        </aside>
      )}

      <AnimatePresence>
        {isCompact && isMobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.12 : 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-0 z-50 flex overflow-hidden"
          >
            <div
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-lg"
              onClick={() => setIsMobileMenuOpen(false)}
            />
            <motion.div
              ref={mobileMenuPanelRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Menu de navegação"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={
                reduceMotion ? { duration: 0.12 } : { duration: 0.3, ease: [0.32, 0.72, 0, 1] }
              }
              drag="x"
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={{ left: 0.4, right: 0 }}
              dragMomentum={false}
              onDragEnd={(_, info) => {
                // velocity em px/ms: gesto rápido ≈ >0.5 px/ms para a esquerda
                if (info.offset.x < -80 || info.velocity.x < -0.5) setIsMobileMenuOpen(false);
              }}
              className="relative w-64 max-w-[82vw] h-full shadow-ih-lg outline-none"
            >
              <DashboardSidebar {...sidebarProps} />
              <SidebarEdgeHandle variant="close" onClick={() => setIsMobileMenuOpen(false)} />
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
          className={`flex-1 min-w-0 overflow-x-clip ${isCompact && isMobileMenuOpen ? "overflow-hidden" : "overflow-y-auto"} ${isDashboard ? "" : isMobile ? "p-4" : "p-6 lg:p-8"}`}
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
          role={userRole}
          onClose={() => setIsGlobalSearchOpen(false)}
        />

        {isMobile && (
          <MobileBottomNavigation
            activePath={location.pathname}
            onOpenMore={() => setIsMobileMenuOpen(true)}
          />
        )}

        {/* Aba flutuante para reabrir o menu (fica montada para devolver o foco ao fechar) */}
        {isMobile && (
          <div className={isMobileMenuOpen ? "hidden" : undefined}>
            <SidebarEdgeHandle variant="open" onClick={() => setIsMobileMenuOpen(true)} />
          </div>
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
