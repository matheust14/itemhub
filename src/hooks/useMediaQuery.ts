import { useEffect, useState } from "react";

/**
 * Hook único de breakpoint estrutural: desktop/tablet (≥768px) vs mobile.
 * Usa matchMedia e ouve o evento `change`, atualizando ao redimensionar ou
 * girar a tela sem perder o estado dos componentes.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(
    () => typeof window !== "undefined" && window.matchMedia(query).matches
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const handleChange = (event: MediaQueryListEvent) => setMatches(event.matches);
    setMatches(media.matches);
    media.addEventListener("change", handleChange);
    return () => media.removeEventListener("change", handleChange);
  }, [query]);

  return matches;
}

/** true quando a largura é ≥768px (tablet e desktop seguem o layout amplo). */
export function useIsDesktop(): boolean {
  return useMediaQuery("(min-width: 768px)");
}
