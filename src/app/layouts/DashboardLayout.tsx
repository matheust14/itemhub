import { motion } from "framer-motion";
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

import { DashboardHeader } from "./DashboardHeader.js";
import { FloatingNav } from "./FloatingNav.js";
import { GlobalSearchDialog } from "./GlobalSearchDialog.js";
import { getDashboardBreadcrumb } from "./layoutNavigation.js";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({ children }) => {
  const [isBellOpen, setIsBellOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);

  const location = useLocation();
  const isDashboard = location.pathname === "/";
  const navigate = useNavigate();

  // Fecha menus suspensos do cabeçalho ao trocar de página.
  useEffect(() => {
    setIsBellOpen(false);
    setIsUserMenuOpen(false);
  }, [location.pathname]);
  const { user, role, status } = useAuth();
  const { confirm, dialog } = useConfirm();
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const userRole = role;
  const userName = user?.displayName || user?.email || "Usuário";
  const { showToast } = useToast();
  const { isMobile } = useDevice();
  const isAdmin = can(userRole, "approveUsers");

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
  }, [isBellOpen, isUserMenuOpen, navigate]);

  // Realce do liquid glass que acompanha o mouse (somente pointer fino).
  useEffect(() => {
    if (!window.matchMedia("(pointer: fine)").matches) return;
    const handlePointerMove = (event: PointerEvent) => {
      const target = event.target;
      const glass =
        target instanceof HTMLElement ? target.closest<HTMLElement>(".liquid-glass") : null;
      if (!glass) return;
      const rect = glass.getBoundingClientRect();
      glass.style.setProperty("--ih-glass-mx", `${event.clientX - rect.left}px`);
      glass.style.setProperty("--ih-glass-my", `${event.clientY - rect.top}px`);
    };
    document.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => document.removeEventListener("pointermove", handlePointerMove);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setIsGlobalSearchOpen((open) => !open);
        setIsBellOpen(false);
        return;
      }
      if (event.key !== "Escape") return;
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

  const [sectionTitle, pageTitle] = getDashboardBreadcrumb(location.pathname).split(" / ");

  return (
    <div
      className={`flex h-dvh w-full overflow-hidden font-sans ${
        isDashboard ? "bg-[#0a0f1f] text-[#e8ecf6]" : "bg-canvas text-ink"
      }`}
      data-theme={isDashboard ? "dark" : undefined}
    >
      <div className="relative flex-1 flex flex-col h-full min-w-0 bg-canvas">
        <DashboardHeader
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
          onBack={handleSmartBack}
          onOpenSearch={() => setIsGlobalSearchOpen(true)}
        />

        {/* Espaçador no fluxo: preserva a altura do header fixo sem sobrepor o padding das páginas */}
        <div aria-hidden="true" className="h-16 shrink-0" />

        <main
          className={`flex-1 min-w-0 overflow-y-auto overflow-x-clip pb-[calc(6rem+env(safe-area-inset-bottom,0px))] ${isDashboard ? "" : isMobile ? "p-4" : "p-6 lg:p-8"}`}
        >
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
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

        <WelcomeCard
          open={welcomeOpen}
          name={user?.displayName?.trim().split(/\s+/)[0] || user?.email?.split("@")[0] || undefined}
          onClose={() => setWelcomeOpen(false)}
        />
        {dialog}
      </div>

      <FloatingNav />
    </div>
  );
};
