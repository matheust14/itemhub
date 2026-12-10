/**
 * ItemHub Design System — Fonte única de verdade (Web + PDF)
 *
 * Para ajustar a identidade visual no futuro:
 * 1. Altere as cores primárias, de destaque ou neutras aqui em `designTokens`.
 * 2. Sincronize os triplets RGB em `src/index.css` (ou chame `applyCssTokens` no bootstrap).
 * 3. Todos os PDFs (`src/lib/pdfReport.ts`), gráficos (`Dashboard.tsx`) e marca (`Logo.tsx`)
 *    leem diretamente deste arquivo.
 */

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";
export type RgbTuple = [number, number, number];

export interface ThemePalette {
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  surfaceSubtle: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkSecondary: string;
  inkMuted: string;
  primary: string;
  primaryHover: string;
  primaryText: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  success: string;
  successSolid: string;
  successSoft: string;
  warning: string;
  warningSolid: string;
  warningSoft: string;
  danger: string;
  dangerSolid: string;
  dangerSoft: string;
  focus: string;
}

function hexToRgbTuple(hex: string): RgbTuple {
  const normalized = hex.replace("#", "");
  const r = Number.parseInt(normalized.slice(0, 2), 16);
  const g = Number.parseInt(normalized.slice(2, 4), 16);
  const b = Number.parseInt(normalized.slice(4, 6), 16);
  return [r, g, b];
}

function hexToRgbString(hex: string): string {
  return hexToRgbTuple(hex).join(" ");
}

export const designTokens = {
  brand: {
    name: "ItemHub",
    tagline: "Gestão de Publicações & Estoque",
    organization: "Congregação Local · Salão do Reino",
    markTop: "#38BDF8",
    markLeft: "#2563EB",
    markRight: "#1D4ED8",
    markCheck: "#FFFFFF",
  },

  typography: {
    displayFamily: "'Inter', system-ui, -apple-system, sans-serif",
    sansFamily: "'Inter', system-ui, -apple-system, sans-serif",
    monoFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
    scale: {
      xs: "0.75rem", // 12px — legenda
      sm: "0.8125rem", // 13px
      base: "0.875rem", // 14px — corpo
      md: "1rem", // 16px — subtítulo
      lg: "1.125rem", // 18px
      xl: "1.25rem", // 20px — seção
      "2xl": "1.5rem", // 24px
      "3xl": "1.75rem", // 28px — título de página
    },
    semantic: {
      pageTitle: "1.75rem", // 28px / 700
      sectionTitle: "1.25rem", // 20px / 600
      subtitle: "1rem", // 16px / 600
      body: "0.875rem", // 14px / 400
      caption: "0.75rem", // 12px / 500
    },
    lineHeight: {
      tight: 1.25,
      snug: 1.35,
      normal: 1.5,
      relaxed: 1.625,
    },
    weights: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
  },

  spacing: {
    unit: 4,
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    "2xl": 48,
  },

  radius: {
    sm: "0.5rem", // 8px — inputs e botões
    md: "0.75rem", // 12px — cards
    lg: "1rem", // 16px — modais
    xl: "1rem", // 16px
    full: "9999px",
  },

  motion: {
    fastMs: 150,
    baseMs: 200,
    slowMs: 250,
    easing: [0.22, 1, 0.36, 1] as const,
  },

  icons: {
    strokeWidth: 1.75,
    sizes: {
      xs: 14,
      sm: 16,
      md: 18,
      lg: 20,
    },
  },

  themes: {
    light: {
      bg: "#F8FAFC",
      surface: "#FFFFFF",
      surfaceElevated: "#FFFFFF",
      surfaceMuted: "#F1F5F9",
      surfaceSubtle: "#E2E8F0",
      border: "#E2E8F0",
      borderStrong: "#CBD5E1",
      ink: "#0F172A",
      inkSecondary: "#475569",
      inkMuted: "#64748B",
      primary: "#2563EB",
      primaryHover: "#1D4ED8",
      primaryText: "#1D4ED8",
      primarySoft: "#EFF6FF",
      accent: "#0E7490",
      accentSoft: "#ECFEFF",
      success: "#047857",
      successSolid: "#059669",
      successSoft: "#ECFDF5",
      warning: "#B45309",
      warningSolid: "#D97706",
      warningSoft: "#FFFBEB",
      danger: "#B91C1C",
      dangerSolid: "#DC2626",
      dangerSoft: "#FEF2F2",
      focus: "#2563EB",
    } satisfies ThemePalette,

    dark: {
      bg: "#0B0F17",
      surface: "#111827",
      surfaceElevated: "#172033",
      surfaceMuted: "#0E1420",
      surfaceSubtle: "#1E293B",
      border: "#232E42",
      borderStrong: "#334155",
      ink: "#F1F5F9",
      inkSecondary: "#94A3B8",
      inkMuted: "#7C8BA1",
      primary: "#3B6FF5",
      primaryHover: "#2563EB",
      primaryText: "#7AA2FF",
      primarySoft: "#1E3A8A",
      accent: "#38BDF8",
      accentSoft: "#0C4A6E",
      success: "#34D399",
      successSolid: "#059669",
      successSoft: "#064E3B",
      warning: "#FBBF24",
      warningSolid: "#D97706",
      warningSoft: "#78350F",
      danger: "#F87171",
      dangerSolid: "#DC2626",
      dangerSoft: "#7F1D1D",
      focus: "#60A5FA",
    } satisfies ThemePalette,
  },

  charts: {
    light: {
      palette: ["#2563EB", "#0E7490", "#3B82F6", "#0284C7", "#4F46E5", "#0D9488", "#64748B"],
      grid: "#E2E8F0",
      axisTick: "#64748B",
      tooltipBg: "#FFFFFF",
      tooltipBorder: "#E2E8F0",
      tooltipText: "#0F172A",
      cursorFill: "rgba(15, 23, 42, 0.04)",
    },
    dark: {
      palette: ["#4F83FF", "#38BDF8", "#60A5FA", "#22D3EE", "#818CF8", "#2DD4BF", "#94A3B8"],
      grid: "#1E293B",
      axisTick: "#7C8BA1",
      tooltipBg: "#172033",
      tooltipBorder: "#334155",
      tooltipText: "#F1F5F9",
      cursorFill: "rgba(255, 255, 255, 0.04)",
    },
  },

  pdf: {
    marginMm: 14,
    fontFamily: "helvetica" as const,
    colors: {
      ink: hexToRgbTuple("#0F172A"),
      inkSecondary: hexToRgbTuple("#475569"),
      inkMuted: hexToRgbTuple("#64748B"),
      primary: hexToRgbTuple("#1D4ED8"),
      accent: hexToRgbTuple("#0E7490"),
      surface: hexToRgbTuple("#FFFFFF"),
      surfaceMuted: hexToRgbTuple("#F8FAFC"),
      surfaceHeader: hexToRgbTuple("#F1F5F9"),
      border: hexToRgbTuple("#E2E8F0"),
      borderStrong: hexToRgbTuple("#CBD5E1"),
      successText: hexToRgbTuple("#047857"),
      successBg: hexToRgbTuple("#ECFDF5"),
      warningText: hexToRgbTuple("#B45309"),
      warningBg: hexToRgbTuple("#FFFBEB"),
      dangerText: hexToRgbTuple("#B91C1C"),
      dangerBg: hexToRgbTuple("#FEF2F2"),
      brandTop: hexToRgbTuple("#38BDF8"),
      brandLeft: hexToRgbTuple("#2563EB"),
      brandRight: hexToRgbTuple("#1D4ED8"),
    },
  },
} as const;

export function applyThemeCssVariables(resolved: ResolvedTheme): void {
  if (typeof document === "undefined") return;
  const palette = designTokens.themes[resolved];
  const root = document.documentElement;
  root.setAttribute("data-theme", resolved);
  root.classList.toggle("dark", resolved === "dark");
  root.style.colorScheme = resolved;

  const entries: Array<[string, string]> = [
    ["--ih-bg", hexToRgbString(palette.bg)],
    ["--ih-surface", hexToRgbString(palette.surface)],
    ["--ih-surface-elevated", hexToRgbString(palette.surfaceElevated)],
    ["--ih-surface-muted", hexToRgbString(palette.surfaceMuted)],
    ["--ih-surface-subtle", hexToRgbString(palette.surfaceSubtle)],
    ["--ih-border", hexToRgbString(palette.border)],
    ["--ih-border-strong", hexToRgbString(palette.borderStrong)],
    ["--ih-ink", hexToRgbString(palette.ink)],
    ["--ih-ink-secondary", hexToRgbString(palette.inkSecondary)],
    ["--ih-ink-muted", hexToRgbString(palette.inkMuted)],
    ["--ih-primary", hexToRgbString(palette.primary)],
    ["--ih-primary-hover", hexToRgbString(palette.primaryHover)],
    ["--ih-primary-text", hexToRgbString(palette.primaryText)],
    ["--ih-primary-soft", hexToRgbString(palette.primarySoft)],
    ["--ih-accent", hexToRgbString(palette.accent)],
    ["--ih-accent-soft", hexToRgbString(palette.accentSoft)],
    ["--ih-success", hexToRgbString(palette.success)],
    ["--ih-success-solid", hexToRgbString(palette.successSolid)],
    ["--ih-success-soft", hexToRgbString(palette.successSoft)],
    ["--ih-warning", hexToRgbString(palette.warning)],
    ["--ih-warning-solid", hexToRgbString(palette.warningSolid)],
    ["--ih-warning-soft", hexToRgbString(palette.warningSoft)],
    ["--ih-danger", hexToRgbString(palette.danger)],
    ["--ih-danger-solid", hexToRgbString(palette.dangerSolid)],
    ["--ih-danger-soft", hexToRgbString(palette.dangerSoft)],
    ["--ih-focus", hexToRgbString(palette.focus)],
  ];

  for (const [cssVar, value] of entries) {
    root.style.setProperty(cssVar, value);
  }

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute("content", palette.bg);
  }
}
