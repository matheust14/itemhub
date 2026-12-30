import { Moon, Sun } from "lucide-react";
import React from "react";

import { useTheme } from "@/contexts/ThemeContext.js";

// 9. Tabs Acessíveis
interface TabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className = "",
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (next: T) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={`inline-flex flex-wrap items-center gap-1 rounded-[12px] bg-surface-muted p-1 border border-line ${className}`}
    >
      {items.map((tab) => {
        const active = tab.id === value;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-medium motion-fast ${
              active
                ? "bg-surface text-ink shadow-ih-xs border border-line"
                : "text-ink-secondary hover:text-ink border border-transparent"
            }`}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`tabular-nums text-[11px] px-1.5 py-0.5 rounded-full ${active ? "bg-primary/10 text-primary-text" : "text-ink-muted"}`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

// 11. Alternador de Tema (Claro / Escuro)
export const ThemeToggle: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? "Mudar para modo claro" : "Mudar para modo escuro"}
      title={isDark ? "Modo claro" : "Modo escuro"}
      className={`inline-flex items-center justify-center gap-2 rounded-[10px] ${compact ? "liquid-glass" : "bg-surface"} hover:bg-surface-muted/70 text-ink-secondary hover:text-ink motion-fast ${
        compact ? "w-10 h-10" : "h-9 px-3 text-xs font-medium"
      }`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-warning" strokeWidth={2.5} />
      ) : (
        <Moon className="w-4 h-4 text-primary-text" strokeWidth={2.5} />
      )}
      {!compact && <span>{isDark ? "Claro" : "Escuro"}</span>}
    </button>
  );
};
