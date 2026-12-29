import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { can } from "@/core/security";
import { countItemsNeedingRestock } from "@/features/items";
import { useAuth } from "@/hooks/useAuth.js";
import { logout } from "@/services/auth.js";
import { clearWelcomePending, useConfirm, useToast } from "@/shared/components";
import {
  RefAiIcon,
  RefCalcIcon,
  RefChartIcon,
  RefChevronRightIcon,
  RefCubeIcon,
  RefFileIcon,
  RefGridIcon,
  RefHomeIcon,
  RefLayersIcon,
  RefLogoutIcon,
  RefNoteIcon,
  RefShieldIcon,
  RefSlidersIcon,
  RefSwapIcon,
  RefUserCheckIcon,
  RefUserIcon,
  RefUsersIcon,
  RefXIcon,
} from "@/shared/components/refIcons";

import { usePendingApprovalNotifications } from "../hooks/usePendingApprovalNotifications.js";
import { type DashboardAdminNavItem,dashboardAdminNavItems } from "./layoutNavigation.js";

const isActivePath = (pathname: string, path: string) =>
  path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);

const AI_PATH = "/inventory-analysis";

interface MoreItem {
  label: string;
  path?: string;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  badge?: number;
  danger?: boolean;
  onClick?: () => void;
}

/**
 * Barra de navegação flutuante do design-reference.
 * Mobile: fixa embaixo (16px laterais, 12px base), some ao rolar para baixo.
 * Desktop: cápsula centralizada de 700px. "Mais" abre tela cheia no mobile e
 * painel de 3 colunas no desktop.
 */
export const FloatingNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, role } = useAuth();
  const reduceMotion = useReducedMotion();
  const { confirm, dialog } = useConfirm();
  const { showToast } = useToast();
  const [moreOpen, setMoreOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const moreOpenRef = useRef(moreOpen);
  moreOpenRef.current = moreOpen;
  const [restockCount, setRestockCount] = useState(0);
  const scrollTops = useRef(new WeakMap<object, number>());

  const isAdmin = can(role, "approveUsers");
  const pendingApprovals = usePendingApprovalNotifications(isAdmin, user?.uid);

  const moreActive = useMemo(
    () =>
      [
        "/organization",
        "/notes",
        "/reports",
        "/calculator",
        "/admin/approvals",
        "/admin/users",
        "/admin/logs",
        "/profile",
        "/settings",
      ].some((path) => isActivePath(location.pathname, path)),
    [location.pathname]
  );

  // Recolhe a barra em um botão ao rolar para baixo e expande ao rolar para
  // cima ou voltar ao topo. Variações < 10px são ignoradas e o menu "Mais"
  // aberto impede o recolhimento.
  useEffect(() => {
    scrollTops.current = new WeakMap();
    const handleScroll = (event: Event) => {
      if (moreOpenRef.current) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest('[role="dialog"], .ai-chat-overlay, .ai-chat-drawer')
      )
        return;
      const top = target instanceof HTMLElement ? target.scrollTop : window.scrollY;
      const key = target instanceof Document ? window : (target as object);
      const last = scrollTops.current.get(key) ?? top;
      scrollTops.current.set(key, top);
      if (top < 24) {
        setCollapsed(false);
        return;
      }
      const delta = top - last;
      if (Math.abs(delta) < 10) return;
      setCollapsed(delta > 0);
    };
    document.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", handleScroll, true);
  }, []);

  // Badge de reposição no item "Itens".
  useEffect(() => {
    let cancelled = false;
    const refresh = () => {
      countItemsNeedingRestock()
        .then((count) => {
          if (!cancelled) setRestockCount(count);
        })
        .catch(() => {
          if (!cancelled) setRestockCount(0);
        });
    };
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", refresh);
    };
  }, [location.pathname]);

  const handleLogout = useCallback(async () => {
    setMoreOpen(false);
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
      navigate("/login");
    } catch (error) {
      console.error("Falha ao encerrar sessão:", error);
      showToast("Não foi possível encerrar a sessão. Tente novamente.", "error");
    }
  }, [confirm, navigate, showToast]);

  // Esc fecha o painel "Mais".
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [moreOpen]);

  const adminItems = useMemo<MoreItem[]>(
    () =>
      dashboardAdminNavItems
        .filter((item: DashboardAdminNavItem) => can(role, item.permission))
        .map((item) => ({
          label: item.label,
          path: item.path,
          icon: adminIconFor(item.path),
          badge: item.path === "/admin/approvals" ? pendingApprovals : undefined,
        })),
    [role, pendingApprovals]
  );

  const geralItems: MoreItem[] = [
    { label: "Organização", path: "/organization", icon: RefLayersIcon },
    { label: "Anotações", path: "/notes", icon: RefNoteIcon },
    { label: "Análise inteligente", path: AI_PATH, icon: RefChartIcon },
    { label: "Relatórios", path: "/reports", icon: RefFileIcon },
    { label: "Calculadora", path: "/calculator", icon: RefCalcIcon },
  ];
  const contaItems: MoreItem[] = [
    { label: "Perfil", path: "/profile", icon: RefUserIcon },
    { label: "Configurações", path: "/settings", icon: RefSlidersIcon },
  ];
  const sairItem: MoreItem = {
    label: "Sair do sistema",
    icon: RefLogoutIcon,
    danger: true,
    onClick: () => void handleLogout(),
  };

  const collapsedIsAi = isActivePath(location.pathname, AI_PATH);
  const collapsedIsMore = moreActive;
  const collapsedLabel = collapsedIsAi ? "Assistente IA" : collapsedIsMore ? "Mais" : "Início";

  const tabClass = (active: boolean) =>
    `relative flex h-[52px] w-[66px] flex-none flex-col items-center justify-center gap-[3px] rounded-[18px] text-[11px] font-semibold leading-none motion-fast focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus ${
      active ? "text-ink" : "text-[#9BA5C0] hover:text-[#E6EBF7]"
    }`;

  const renderTab = (
    path: string,
    label: string,
    Icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>,
    badge?: number
  ) => {
    const active = isActivePath(location.pathname, path);
    return (
      <Link
        key={path}
        to={path}
        aria-label={label}
        aria-current={active ? "page" : undefined}
        className={tabClass(active)}
      >
        {active && (
          <motion.span
            layoutId={reduceMotion ? undefined : "ih-floating-nav-active"}
            className="ih-tab-marker absolute inset-0 rounded-[18px]"
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            aria-hidden="true"
          />
        )}
        <span className="relative flex h-5 w-5 items-center justify-center">
          <Icon size={20} strokeWidth={active ? 1.7 : 1.7} aria-hidden="true" />
          {badge != null && badge > 0 && (
            <span
              className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-solid px-1 text-[9px] font-bold leading-none text-white tabular-nums shadow-ih-xs"
              aria-label={`${badge} título${badge === 1 ? "" : "s"} para repor`}
            >
              {badge > 99 ? "99+" : badge}
            </span>
          )}
        </span>
        <span className="relative">{label}</span>
      </Link>
    );
  };

  const renderMoreItem = (item: MoreItem) => {
    const Icon = item.icon;
    const active = item.path ? isActivePath(location.pathname, item.path) : false;
    const inner = (
      <>
        <Icon size={20} className={item.danger ? "text-[#FF7A7A]" : undefined} aria-hidden="true" />
        <span className="ih-more-item-label">{item.label}</span>
        {item.badge != null && item.badge > 0 && (
          <span className="ih-more-item-badge">{item.badge > 99 ? "99+" : item.badge}</span>
        )}
        {item.path && (
          <RefChevronRightIcon size={16} className="md:hidden text-ink-muted" aria-hidden="true" />
        )}
      </>
    );
    const cls = `ih-more-item ${active ? "ih-more-item--active" : ""} ${
      item.danger ? "ih-more-item--danger" : ""
    }`;
    if (item.onClick) {
      return (
        <button key={item.label} type="button" onClick={item.onClick} className={cls}>
          {inner}
        </button>
      );
    }
    return (
      <Link
        key={item.path}
        to={item.path!}
        onClick={() => setMoreOpen(false)}
        aria-current={active ? "page" : undefined}
        className={cls}
      >
        {inner}
      </Link>
    );
  };

  const renderMoreColumn = (title: string, items: MoreItem[]) => (
    <div className="ih-more-col" key={title} role="group" aria-label={title}>
      <div className="ih-more-label">{title}</div>
      {items.map(renderMoreItem)}
    </div>
  );

  const aiActive = isActivePath(location.pathname, AI_PATH);

  return (
    <>
      <div className="ih-tabbar-wrap ih-keyboard-hide">
        <motion.div
          layout={!reduceMotion}
          transition={{
            layout: reduceMotion ? { duration: 0 } : { type: "spring", stiffness: 320, damping: 30 },
            borderRadius: { duration: reduceMotion ? 0 : 0.3, ease: "easeOut" },
          }}
          animate={{ borderRadius: collapsed ? 999 : 33 }}
          className={`ih-tabbar pointer-events-auto relative flex items-center justify-between ${
            collapsed ? "ml-1 h-14 w-14" : "h-[65px] w-full px-1.5"
          }`}
        >
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label={`Expandir navegação — ${collapsedLabel}`}
              className="flex h-full w-full items-center justify-center rounded-full text-[#7AA2FF] motion-fast focus-visible:outline-none"
            >
              {collapsedIsAi ? (
                <span
                  className="ih-tab-ai"
                  style={{ width: 40, height: 40, borderWidth: 3 }}
                  aria-hidden="true"
                >
                  <RefAiIcon size={20} className="text-[#0F2A66]" />
                </span>
              ) : (
                <RefGridIcon size={26} aria-hidden="true" />
              )}
            </button>
          ) : (
            <>
              {renderTab("/", "Início", RefHomeIcon)}
              {renderTab("/items", "Itens", RefCubeIcon, restockCount)}
              {renderTab("/movements", "Movimentos", RefSwapIcon)}
              <Link
                to={AI_PATH}
                aria-label="Assistente IA"
                aria-current={aiActive ? "page" : undefined}
                className="ih-tab-ai mx-0.5"
              >
                <RefAiIcon size={26} className="text-[#0F2A66]" strokeWidth={1.7} />
              </Link>
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                aria-label="Mais seções"
                aria-haspopup="dialog"
                aria-expanded={moreOpen}
                className={tabClass(moreActive)}
              >
                {moreActive && (
                  <motion.span
                    layoutId={reduceMotion ? undefined : "ih-floating-nav-active"}
                    className="ih-tab-marker absolute inset-0 rounded-[18px]"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative flex h-5 w-5 items-center justify-center">
                  <RefGridIcon size={20} aria-hidden="true" />
                </span>
                <span className="relative">Mais</span>
              </button>
            </>
          )}
        </motion.div>
      </div>

      <AnimatePresence>
        {moreOpen && (
          <motion.div
            className="ih-more-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduceMotion ? 0 : 0.18 }}
            onClick={(event) => {
              if (event.target === event.currentTarget) setMoreOpen(false);
            }}
            role="dialog"
            aria-modal="true"
            aria-label="Mais seções"
          >
            <motion.div
              className="ih-more-panel"
              initial={reduceMotion ? false : { y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reduceMotion ? undefined : { y: 24, opacity: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
            >
              <div className="ih-more-title flex items-center justify-between md:hidden">
                Mais
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Fechar"
                  className="ih-icon-btn"
                >
                  <RefXIcon size={20} aria-hidden="true" />
                </button>
              </div>
              {renderMoreColumn("Geral", geralItems)}
              {adminItems.length > 0 && renderMoreColumn("Administração", adminItems)}
              {renderMoreColumn("Conta", [...contaItems, sairItem])}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {dialog}
    </>
  );
};

function adminIconFor(path: string) {
  switch (path) {
    case "/admin/approvals":
      return RefUserCheckIcon;
    case "/admin/users":
      return RefUsersIcon;
    case "/admin/logs":
      return RefShieldIcon;
    default:
      return RefShieldIcon;
  }
}
