import { motion, useReducedMotion } from "framer-motion";
import { ChevronRight, LogOut, Settings, User } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { IconType } from "react-icons";
import {
  IoCube,
  IoCubeOutline,
  IoGrid,
  IoGridOutline,
  IoHome,
  IoHomeOutline,
  IoSwapHorizontal,
  IoSwapHorizontalOutline,
} from "react-icons/io5";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { can } from "@/core/security";
import { countItemsNeedingRestock } from "@/features/items";
import { useAuth } from "@/hooks/useAuth.js";
import { logout } from "@/services/auth.js";
import { clearWelcomePending, Modal, useConfirm, useToast } from "@/shared/components";
import { IaTabLogo } from "@/shared/components/IaTabLogo.js";

import { usePendingApprovalNotifications } from "../hooks/usePendingApprovalNotifications.js";
import {
  dashboardAdminNavItems,
  type DashboardNavItem,
  dashboardNavItems,
} from "./layoutNavigation.js";

/** Rotas exibidas diretamente na barra (as demais ficam em "Mais"). */
const PRIMARY_PATHS = ["/", "/items", "/movements", "/inventory-analysis"];

const SHORT_LABELS: Record<string, string> = {
  "/": "Início",
  "/items": "Itens",
  "/movements": "Movimentos",
  "/inventory-analysis": "IA",
};

const isActivePath = (pathname: string, path: string) =>
  path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);

/** Ícones Ionicons (contorno nas inativas, preenchidos nas ativas) da barra inferior. */
const NAV_ICONS: Record<string, { outline: IconType; filled: IconType }> = {
  "/": { outline: IoHomeOutline, filled: IoHome },
  "/items": { outline: IoCubeOutline, filled: IoCube },
  "/movements": { outline: IoSwapHorizontalOutline, filled: IoSwapHorizontal },
};
const MORE_ICONS = { outline: IoGridOutline, filled: IoGrid };

interface NavEntry {
  label: string;
  path: string;
  icon: DashboardNavItem["icon"];
  badge?: number;
}

/**
 * Barra de navegação flutuante (pílula) única da plataforma.
 * Mobile: fixa embaixo, some ao rolar para baixo e com o teclado aberto.
 * Desktop: mesma pílula centralizada embaixo. Itens excedentes vão para "Mais".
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

  const primaryItems = useMemo(
    () => dashboardNavItems.filter((item) => PRIMARY_PATHS.includes(item.path)),
    []
  );
  const moreActive = useMemo(
    () =>
      dashboardNavItems.some(
        (item) => !PRIMARY_PATHS.includes(item.path) && isActivePath(location.pathname, item.path)
      ) ||
      location.pathname === "/profile" ||
      location.pathname === "/settings" ||
      location.pathname.startsWith("/admin/"),
    [location.pathname]
  );

  // Recolhe a barra em um botão ao rolar para baixo e expande ao rolar para
  // cima ou voltar ao topo. Variações < 10px são ignoradas e o menu "Mais"
  // aberto impede o recolhimento. Funciona na janela e em containers internos.
  useEffect(() => {
    scrollTops.current = new WeakMap();
    const handleScroll = (event: Event) => {
      if (moreOpenRef.current) return;
      const target = event.target;
      // Ignora rolagem dentro de modais/bottom sheets para não recolher a barra.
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

  // Badge de reposição no item "Itens": contagem agregada, atualizada por
  // navegação e quando a aba/janela volta ao foco.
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

  const sections = useMemo(() => {
    const grouped = dashboardNavItems.reduce<Array<{ title: string; items: DashboardNavItem[] }>>(
      (acc, item) => {
        const title = item.section || "Geral";
        const existing = acc.find((section) => section.title === title);
        if (existing) existing.items.push(item);
        else acc.push({ title, items: [item] });
        return acc;
      },
      []
    );
    return grouped;
  }, []);

  const adminItems = useMemo(
    () =>
      dashboardAdminNavItems
        .filter((item) => can(role, item.permission))
        .map<NavEntry>((item) => ({
          ...item,
          badge: item.path === "/admin/approvals" ? pendingApprovals : undefined,
        })),
    [role, pendingApprovals]
  );

  const accountItems: NavEntry[] = [
    { label: "Perfil", path: "/profile", icon: User },
    { label: "Configurações", path: "/settings", icon: Settings },
  ];

  // Ícone exibido no botão recolhido: o da aba atual (preenchido, cor de ativa).
  const collapsedPrimary = primaryItems.find((item) =>
    isActivePath(location.pathname, item.path)
  );
  const collapsedIsAi = collapsedPrimary?.path === "/inventory-analysis";
  const collapsedIsMore = !collapsedPrimary && moreActive;
  const CollapsedIcon = collapsedPrimary
    ? (NAV_ICONS[collapsedPrimary.path]?.filled ?? IoHome)
    : collapsedIsMore
      ? MORE_ICONS.filled
      : IoHome;
  const collapsedLabel = collapsedIsAi
    ? "IA"
    : collapsedIsMore
      ? "Mais"
      : collapsedPrimary
        ? (SHORT_LABELS[collapsedPrimary.path] ?? collapsedPrimary.label)
        : "Início";

  const renderSheetRow = (entry: NavEntry) => {
    const Icon = entry.icon;
    const active = isActivePath(location.pathname, entry.path);
    return (
      <li key={entry.path}>
        <Link
          to={entry.path}
          onClick={() => setMoreOpen(false)}
          aria-current={active ? "page" : undefined}
          className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium motion-fast ${
            active
              ? "bg-primary/10 text-primary-text"
              : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
          }`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-secondary">
            <Icon className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
          </span>
          <span className="min-w-0 flex-1 truncate">{entry.label}</span>
          {entry.badge != null && entry.badge > 0 && (
            <span className="rounded-full bg-danger-solid px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
              {entry.badge > 99 ? "99+" : entry.badge}
            </span>
          )}
          <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
        </Link>
      </li>
    );
  };

  return (
    <>
      <nav
        aria-label="Navegação principal"
        className="ih-keyboard-hide pointer-events-none fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-40 px-3 sm:px-6"
      >
        <motion.div
          layout={!reduceMotion}
          transition={{
            layout: reduceMotion
              ? { duration: 0 }
              : { type: "spring", stiffness: 320, damping: 30 },
            borderRadius: { duration: reduceMotion ? 0 : 0.3, ease: "easeOut" },
          }}
          animate={{ borderRadius: collapsed ? 999 : 24 }}
          className={
            collapsed
              ? "ih-tabbar pointer-events-auto relative ml-1 flex h-14 w-14 items-center justify-center sm:ml-3"
              : "ih-tabbar pointer-events-auto relative mx-auto flex w-full max-w-[480px] items-stretch justify-between gap-1 rounded-[24px] p-1.5 sm:w-auto sm:max-w-[560px]"
          }
        >
          {collapsed ? (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              aria-label={`Expandir navegação — ${collapsedLabel}`}
              className="flex h-full w-full items-center justify-center rounded-full text-primary-text motion-fast focus-visible:outline-none"
            >
              {collapsedIsAi ? (
                <IaTabLogo className="block h-8 w-8 ih-ia-glow" />
              ) : (
                <CollapsedIcon size={26} aria-hidden="true" />
              )}
            </button>
          ) : (
            <>
          {primaryItems.map((item) => {
            const navIcons = NAV_ICONS[item.path];
            const active = isActivePath(location.pathname, item.path);
            const isAi = item.path === "/inventory-analysis";
            const shortLabel = SHORT_LABELS[item.path] ?? item.label;
            const NavIcon = active ? navIcons?.filled : navIcons?.outline;
            return (
              <Link
                key={item.path}
                to={item.path}
                aria-label={isAi ? "IA" : item.label}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-12 min-w-[64px] flex-1 items-center justify-center rounded-2xl px-2 motion-fast focus-visible:outline-none sm:flex-none ${
                  isAi ? "py-0" : "flex-col gap-0.5 py-1.5"
                } ${active ? "text-primary-text" : "text-ink-muted hover:text-ink"}`}
              >
                {active && (
                  <motion.span
                    layoutId={reduceMotion ? undefined : "ih-floating-nav-active"}
                    className="ih-tab-marker absolute inset-1 rounded-full"
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                    aria-hidden="true"
                  />
                )}
                {isAi ? (
                  <IaTabLogo
                    className={`relative block h-10 w-10 ${active ? "ih-ia-glow" : ""}`}
                  />
                ) : (
                  <>
                    <span className="relative flex h-6 w-6 items-center justify-center">
                      {NavIcon && (
                        <NavIcon
                          size={22}
                          className={active ? "ih-nav-pop" : ""}
                          aria-hidden="true"
                        />
                      )}
                      {item.path === "/items" && restockCount > 0 && (
                        <span
                          className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger-solid px-1 text-[9px] font-bold leading-none text-white tabular-nums shadow-ih-xs"
                          aria-label={`${restockCount} título${restockCount === 1 ? "" : "s"} para repor`}
                        >
                          {restockCount > 99 ? "99+" : restockCount}
                        </span>
                      )}
                    </span>
                    <span className="relative text-[11px] font-semibold leading-tight">
                      {shortLabel}
                    </span>
                  </>
                )}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-label="Mais seções"
            aria-haspopup="dialog"
            aria-expanded={moreOpen}
            className={`relative flex min-h-12 min-w-[64px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1.5 text-[11px] font-semibold leading-tight motion-fast focus-visible:outline-none sm:flex-none ${
              moreActive ? "text-primary-text" : "text-ink-muted hover:text-ink"
            }`}
          >
            {moreActive && (
              <motion.span
                layoutId={reduceMotion ? undefined : "ih-floating-nav-active"}
                className="ih-tab-marker absolute inset-1 rounded-full"
                transition={{ type: "spring", stiffness: 300, damping: 30 }}
                aria-hidden="true"
              />
            )}
            {moreActive ? (
              <IoGrid size={22} className="relative ih-nav-pop" aria-hidden="true" />
            ) : (
              <IoGridOutline size={22} className="relative" aria-hidden="true" />
            )}
            <span className="relative">Mais</span>
          </button>
            </>
          )}
        </motion.div>
      </nav>

      <Modal
        isOpen={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="Mais"
        footer={null}
        size="sm"
      >
        <div className="space-y-5">
          {sections.map((section) => (
            <section key={section.title} aria-label={section.title}>
              <h3 className="mb-1.5 px-1 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                {section.title}
              </h3>
              <ul className="space-y-0.5">{section.items.map(renderSheetRow)}</ul>
            </section>
          ))}

          {adminItems.length > 0 && (
            <section aria-label="Administração">
              <h3 className="mb-1.5 px-1 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
                Administração
              </h3>
              <ul className="space-y-0.5">
                {adminItems.map((item) => {
                  const Icon = item.icon;
                  const active = isActivePath(location.pathname, item.path);
                  return (
                    <li key={item.path}>
                      <Link
                        to={item.path}
                        onClick={() => setMoreOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium motion-fast ${
                          active
                            ? "bg-primary/10 text-primary-text"
                            : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
                        }`}
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-muted text-ink-secondary">
                          <Icon className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        {item.badge != null && item.badge > 0 && (
                          <span className="rounded-full bg-danger-solid px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                            {item.badge > 99 ? "99+" : item.badge}
                          </span>
                        )}
                        <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section aria-label="Conta">
            <h3 className="mb-1.5 px-1 text-[11px] font-medium uppercase tracking-wider text-ink-muted">
              Conta
            </h3>
            <ul className="space-y-0.5">{accountItems.map(renderSheetRow)}</ul>
          </section>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3.5 text-sm font-medium text-danger hover:bg-danger/10 motion-fast"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-danger/10">
              <LogOut className="h-4 w-4" strokeWidth={2.2} aria-hidden="true" />
            </span>
            Sair do sistema
          </button>
        </div>
      </Modal>
      {dialog}
    </>
  );
};
