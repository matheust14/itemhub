import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type DeviceType = "mobile" | "tablet" | "desktop";
export type DeviceOS = "android" | "ios" | "windows" | "macos" | "linux" | "other";

export interface DeviceInfo {
  /** Categoria final usada para escolher o layout. */
  type: DeviceType;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  /** mobile ou tablet: layout compacto, alvos de toque maiores. */
  isCompact: boolean;
  /** O dispositivo tem toque como entrada principal (pointer: coarse). */
  isTouch: boolean;
  isPortrait: boolean;
  /** App instalado como PWA (tela cheia, sem barra do navegador). */
  isStandalone: boolean;
  os: DeviceOS;
  width: number;
  height: number;
}

/** Larguras (px) que separam as categorias. Alinhadas aos breakpoints md/lg do Tailwind. */
export const MOBILE_MAX_WIDTH = 767;
export const TABLET_MAX_WIDTH = 1023;

const SERVER_DEFAULT: DeviceInfo = {
  type: "desktop",
  isMobile: false,
  isTablet: false,
  isDesktop: true,
  isCompact: false,
  isTouch: false,
  isPortrait: false,
  isStandalone: false,
  os: "other",
  width: 1280,
  height: 800,
};

type NavigatorWithUAData = Navigator & {
  userAgentData?: { mobile?: boolean; platform?: string };
};

function detectOS(): DeviceOS {
  const nav = navigator as NavigatorWithUAData;
  const ua = navigator.userAgent || "";
  const platform = (nav.userAgentData?.platform || navigator.platform || "").toLowerCase();

  if (/android/i.test(ua)) return "android";
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  // iPadOS 13+ se identifica como "MacIntel", mas tem tela multitoque.
  if (platform.includes("mac") && navigator.maxTouchPoints > 1) return "ios";
  if (platform.includes("win")) return "windows";
  if (platform.includes("mac")) return "macos";
  if (platform.includes("linux") || platform.includes("cros")) return "linux";
  return "other";
}

/**
 * Decide se o aparelho é mobile, tablet ou desktop.
 *
 * Regra principal: a LARGURA da janela. Assim, um navegador de PC com a janela
 * estreita recebe o layout mobile (comportamento responsivo esperado), e um
 * celular em modo paisagem não é confundido com um desktop.
 * O user agent e o tipo de ponteiro só servem para desempatar casos de borda.
 */
export function detectDevice(): DeviceInfo {
  if (typeof window === "undefined") return SERVER_DEFAULT;

  const width = window.innerWidth;
  const height = window.innerHeight;
  const nav = navigator as NavigatorWithUAData;
  const os = detectOS();

  const isTouch = window.matchMedia?.("(pointer: coarse)").matches ?? navigator.maxTouchPoints > 0;
  const uaSaysMobile = nav.userAgentData?.mobile ?? /android.+mobile|iphone|ipod/i.test(navigator.userAgent);

  let type: DeviceType;
  if (width <= MOBILE_MAX_WIDTH) type = "mobile";
  else if (width <= TABLET_MAX_WIDTH) type = "tablet";
  else type = "desktop";

  // Celular em paisagem: largura > 767 mas é claramente um telefone.
  if (uaSaysMobile && isTouch && Math.min(width, height) <= MOBILE_MAX_WIDTH && type !== "mobile") {
    type = "mobile";
  }

  const isStandalone =
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;

  return {
    type,
    isMobile: type === "mobile",
    isTablet: type === "tablet",
    isDesktop: type === "desktop",
    isCompact: type !== "desktop",
    isTouch,
    isPortrait: height >= width,
    isStandalone,
    os,
    width,
    height,
  };
}

function sameDevice(a: DeviceInfo, b: DeviceInfo): boolean {
  return (
    a.type === b.type &&
    a.isTouch === b.isTouch &&
    a.isPortrait === b.isPortrait &&
    a.isStandalone === b.isStandalone &&
    a.width === b.width &&
    a.height === b.height
  );
}

const DeviceContext = createContext<DeviceInfo>(SERVER_DEFAULT);

export const DeviceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [device, setDevice] = useState<DeviceInfo>(() => detectDevice());

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const next = detectDevice();
        const active = document.activeElement;
        const editingField =
          active instanceof HTMLElement &&
          (active.tagName === "INPUT" ||
            active.tagName === "TEXTAREA" ||
            active.tagName === "SELECT" ||
            active.isContentEditable);
        setDevice((current) => {
          // Teclado virtual aberto altera só a altura: não repaginar o layout.
          if (editingField && current.width === next.width) return current;
          return sameDevice(current, next) ? current : next;
        });
      });
    };

    const queries = [window.matchMedia("(pointer: coarse)"), window.matchMedia("(display-mode: standalone)")];

    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    queries.forEach((query) => query.addEventListener("change", update));
    update();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      queries.forEach((query) => query.removeEventListener("change", update));
    };
  }, []);

  // Expõe o tipo no <html> para quem quiser estilizar com CSS: [data-device="mobile"] { ... }
  useEffect(() => {
    document.documentElement.dataset.device = device.type;
    document.documentElement.dataset.touch = String(device.isTouch);
  }, [device.type, device.isTouch]);

  // Marca <html data-keyboard-open> enquanto o teclado virtual reduz o visual viewport.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const updateKeyboardState = () => {
      const keyboardOpen = window.innerHeight - viewport.height > 150;
      document.documentElement.dataset.keyboardOpen = String(keyboardOpen);
    };
    viewport.addEventListener("resize", updateKeyboardState);
    viewport.addEventListener("scroll", updateKeyboardState);
    updateKeyboardState();
    return () => {
      viewport.removeEventListener("resize", updateKeyboardState);
      viewport.removeEventListener("scroll", updateKeyboardState);
      delete document.documentElement.dataset.keyboardOpen;
    };
  }, []);

  const value = useMemo(() => device, [device]);
  return <DeviceContext.Provider value={value}>{children}</DeviceContext.Provider>;
};

export function useDevice(): DeviceInfo {
  return useContext(DeviceContext);
}

interface DeviceSwitchProps {
  mobile?: React.ReactNode;
  tablet?: React.ReactNode;
  desktop: React.ReactNode;
}

/** Renderiza apenas a versão correspondente ao dispositivo atual (tablet cai em desktop se não informado). */
export const DeviceSwitch: React.FC<DeviceSwitchProps> = ({ mobile, tablet, desktop }) => {
  const { type } = useDevice();
  if (type === "mobile") return <>{mobile ?? tablet ?? desktop}</>;
  if (type === "tablet") return <>{tablet ?? desktop}</>;
  return <>{desktop}</>;
};
