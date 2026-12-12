import { Calculator, History, LayoutDashboard, type LucideIcon, Menu, Package } from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";

interface MobileTab {
  label: string;
  path: string;
  icon: LucideIcon;
}

const mobileTabs: MobileTab[] = [
  { label: "Início", path: "/", icon: LayoutDashboard },
  { label: "Itens", path: "/items", icon: Package },
  { label: "Movimentações", path: "/movements", icon: History },
  { label: "Calc.", path: "/calculator", icon: Calculator },
];

interface MobileBottomNavigationProps {
  activePath: string;
  onOpenMore: () => void;
}

export const MobileBottomNavigation: React.FC<MobileBottomNavigationProps> = ({ activePath, onOpenMore }) => (
  <nav
    aria-label="Navegação principal"
    className="ih-keyboard-hide shrink-0 border-t border-line bg-surface/95 backdrop-blur-md grid grid-cols-5"
    style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
  >
    {mobileTabs.map((tab) => {
      const Icon = tab.icon;
      const isActive = activePath === tab.path;
      return (
        <Link
          key={tab.path}
          to={tab.path}
          className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium motion-fast ${
            isActive ? "text-primary-text" : "text-ink-muted active:text-ink"
          }`}
        >
          <Icon className="w-5 h-5" strokeWidth={2.5} />
          <span>{tab.label}</span>
        </Link>
      );
    })}
    <button
      type="button"
      onClick={onOpenMore}
      className="flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium text-ink-muted active:text-ink motion-fast"
    >
      <Menu className="w-5 h-5" strokeWidth={2.5} />
      <span>Mais</span>
    </button>
  </nav>
);
