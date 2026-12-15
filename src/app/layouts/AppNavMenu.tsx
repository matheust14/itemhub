import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import React, { useCallback, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

import { can } from "@/core/security";
import { useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { logout } from "@/services/auth.js";
import { clearWelcomePending, useConfirm, useToast } from "@/shared/components";

import { usePendingApprovalNotifications } from "../hooks/usePendingApprovalNotifications.js";
import { DashboardSidebar } from "./DashboardSidebar.js";
import { dashboardAdminNavItems, dashboardNavItems } from "./layoutNavigation.js";
import { SidebarEdgeHandle } from "./SidebarEdgeHandle.js";

interface AppNavMenuProps {
  open: boolean;
  onClose: () => void;
  /** Necessário apenas para a aba flutuante de reabrir no celular. */
  onOpen?: () => void;
}

/**
 * Menu lateral de navegação da plataforma fora do DashboardLayout
 * (ex.: tela de IA em tela cheia). Reutiliza o mesmo DashboardSidebar,
 * itens de navegação, permissões e fluxo de logout do layout principal.
 */
export const AppNavMenu: React.FC<AppNavMenuProps> = ({ open, onClose, onOpen }) => {
  const location = useLocation();
  const { user, role } = useAuth();
  const { confirm, dialog } = useConfirm();
  const { showToast } = useToast();
  const isAdmin = can(role, "approveUsers");
  const pendingApprovals = usePendingApprovalNotifications(isAdmin, user?.uid);
  const { isMobile } = useDevice();
  const panelRef = useRef<HTMLDivElement>(null);
  const prevPathRef = useRef(location.pathname);
  const reduceMotion = useReducedMotion();

  const userName = user?.displayName || user?.email || "Usuário";
  const userRole = role;
  const permittedAdminItems = dashboardAdminNavItems.filter((item) => can(userRole, item.permission));

  const handleLogout = async () => {
    const accepted = await confirm({
      title: "Encerrar sessão",
      description: "Deseja encerrar a sessão e sair da sua conta?",
      confirmText: "Sair",
      variant: "primary",
    });
    if (!accepted) return;
    clearWelcomePending();
    try {
      await logout();
    } catch (error) {
      console.error("Falha ao encerrar sessão:", error);
      showToast("Não foi possível encerrar a sessão. Tente novamente.", "error");
    }
  };

  useEffect(() => {
    if (location.pathname !== prevPathRef.current) {
      prevPathRef.current = location.pathname;
      onClose();
    }
  }, [location.pathname, onClose]);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open, onClose]);

  const handleNavigate = useCallback(() => {
    onClose();
  }, [onClose]);

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0.12 : 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-0 z-50 flex overflow-hidden"
          >
            <div
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-lg"
              onClick={onClose}
              aria-hidden="true"
            />
            <motion.div
              ref={panelRef}
              tabIndex={-1}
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
                if (info.offset.x < -80 || info.velocity.x < -0.5) onClose();
              }}
              className="relative w-64 max-w-[82vw] h-full shadow-ih-lg outline-none"
              role="dialog"
              aria-modal="true"
              aria-label="Menu de navegação"
            >
              <DashboardSidebar
                activePath={location.pathname}
                navItems={dashboardNavItems}
                adminItems={permittedAdminItems}
                pendingApprovals={pendingApprovals}
                userName={userName}
                userRole={userRole}
                onNavigate={handleNavigate}
                onLogout={handleLogout}
              />
              <SidebarEdgeHandle variant="close" onClick={onClose} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Aba flutuante para reabrir o menu no celular */}
      {!open && isMobile && onOpen && (
        <div>
          <SidebarEdgeHandle variant="open" onClick={onOpen} />
        </div>
      )}
      {dialog}
    </>
  );
};
