import { ChevronLeft, ChevronRight } from "lucide-react";
import React from "react";

export type SidebarEdgeHandleVariant = "close" | "open" | "desktop";

interface SidebarEdgeHandleProps {
  /**
   * - `close`: barra vertical na borda direita do menu aberto (mobile) — recolhe o menu.
   * - `open`: aba discreta na borda esquerda da tela — reabre o menu (mobile).
   * - `desktop`: barra na borda direita da sidebar — alterna modo compacto/expandido.
   */
  variant: SidebarEdgeHandleVariant;
  /** Estado recolhido (somente `desktop`). */
  collapsed?: boolean;
  onClick: () => void;
}

/**
 * Alça flutuante da barra lateral. Cor sólida, cantos arredondados, sombra suave,
 * >=44px de alvo de toque (reforçado pelo CSS global em pointer: coarse).
 */
export const SidebarEdgeHandle: React.FC<SidebarEdgeHandleProps> = ({
  variant,
  collapsed = false,
  onClick,
}) => {
  const isReopenTab = variant === "open";
  const expanded = variant === "open" ? false : variant === "desktop" ? !collapsed : true;
  const Icon = !expanded ? ChevronRight : ChevronLeft;
  const label =
    variant === "desktop"
      ? expanded
        ? "Recolher menu lateral"
        : "Expandir menu lateral"
      : expanded
        ? "Fechar menu"
        : "Abrir menu";

  if (isReopenTab) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-expanded={false}
        title="Abrir menu"
        className="ih-keyboard-hide fixed left-0 top-1/2 z-40 flex h-16 w-8 -translate-y-1/2 items-center justify-center rounded-r-2xl border border-l-0 border-line bg-surface text-ink-secondary shadow-ih-md motion-fast hover:bg-surface-muted hover:text-ink active:scale-95"
      >
        <Icon className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-expanded={expanded}
      title={label}
      className="absolute right-0 top-1/2 z-40 flex h-20 w-9 -translate-y-1/2 translate-x-1/2 items-center justify-center rounded-full border border-line bg-surface text-ink-secondary shadow-ih-md motion-fast hover:bg-surface-muted hover:text-ink active:scale-95"
    >
      <Icon className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
    </button>
  );
};
