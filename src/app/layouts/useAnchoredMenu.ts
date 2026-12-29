import { useEffect, useRef, useState } from "react";

const DESKTOP_QUERY = "(min-width: 768px)";

interface AnchoredMenuPosition {
  top: number;
  right: number;
}

/**
 * Posiciona um painel suspenso (menu do perfil, notificações) em relação ao
 * elemento gatilho. O painel deve ser renderizado via portal no <body> com
 * `position: fixed`, o que o tira do contexto de empilhamento do cabeçalho
 * (backdrop-filter / transforms dos cards não interferem mais).
 *
 * Em telas < 768px retorna `panelStyle` indefinido para que as classes
 * responsivas (ex.: bottom sheet) assumam o posicionamento.
 */
export function useAnchoredMenu(isOpen: boolean, onClose: () => void) {
  const triggerRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState<AnchoredMenuPosition | null>(null);
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia(DESKTOP_QUERY).matches
  );

  useEffect(() => {
    if (!isOpen) {
      setPosition(null);
      return;
    }

    const update = () => {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      setPosition({
        top: rect.bottom + 8,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    };

    const handleMediaChange = (event: MediaQueryListEvent) => {
      setIsDesktop(event.matches);
      update();
    };

    update();
    const media = window.matchMedia(DESKTOP_QUERY);
    media.addEventListener("change", handleMediaChange);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      media.removeEventListener("change", handleMediaChange);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      onClose();
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [isOpen, onClose]);

  return {
    triggerRef,
    panelRef,
    /** undefined enquanto mede ou em mobile (classes responsivas assumem) */
    panelStyle: isDesktop && position ? { top: position.top, right: position.right } : undefined,
    /** false no desktop até a posição ser medida — evita flash fora do lugar */
    ready: !isDesktop || position !== null,
  };
}
