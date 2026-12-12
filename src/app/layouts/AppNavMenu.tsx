import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import React, { useCallback, useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";

import { can } from "@/core/security";
import { useAuth } from "@/hooks/useAuth.js";
import { logout } from "@/services/auth.js";
import { clearWelcomePending, useConfirm, useToast } from "@/shared/components";

import { usePendingApprovalNotifications } from "../hooks/usePendingApprovalNotifications.js";
import { DashboardSidebar } from "./DashboardSidebar.js";
import { dashboardAdminNavItems, dashboardNavItems } from "./layoutNavigation.js";

interface AppNavMenuProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Menu lateral de navegação da plataforma fora do DashboardLayout
 * (ex.: tela de IA em tela cheia). Reutiliza o mesmo DashboardSidebar,
 * itens de navegação, permissões e fluxo de logout do layout principal.
 */
export const AppNavMenu: React.FC<AppNavMenuProps> = ({ open, onClose }) => {
  const location = useLocation();
  const { user, role } = useAuth();
  const { confirm, dialog } = useConfirm();
  const { showToast } = useToast();
  const isAdmin = can(role, "approveUsers");
  const pendingApprovals = usePendingApprovalNotifications(isAdmin, user?.uid);
  const closeRef = useRef<HTMLButtonElement | null>(null);
  const prevPathRef = useRef(location.pathname);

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
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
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
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-0 z-50 flex overflow-hidden"
          >
            <div
              className="fixed inset-0 bg-slate-950/75 backdrop-blur-lg"
              onClick={onClose}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
              className="relative w-64 max-w-[82vw] h-full shadow-ih-lg"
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
              <button
                ref={closeRef}
                type="button"
                onClick={onClose}
                aria-label="Fechar menu"
                className="absolute top-3 -right-12 w-10 h-10 flex items-center justify-center bg-surface text-ink rounded-xl shadow-ih-md"
              >
                <X className="w-4 h-4" strokeWidth={2.5} />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {dialog}
    </>
  );
};
