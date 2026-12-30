/**
 * Cores de seção do design-reference. Cada tela usa um acento próprio para
 * ícone do cabeçalho, bordas de painéis e tiles de KPI.
 * `fill` é o fundo saturado usado em tiles de KPI "preenchidos".
 */
export interface SectionTone {
  /** Cor de destaque (ícone, borda de painel, texto do título). */
  accent: string;
  /** Fundo escuro saturado para tile de KPI preenchido (opcional). */
  fill?: string;
}

export const SECTION_TONES = {
  home: { accent: "#38BDF8" },
  items: { accent: "#60A5FA" },
  movements: { accent: "#2DD4BF" },
  audit: { accent: "#FB923C" },
  calculator: { accent: "#94A3B8" },
  assistant: { accent: "#4C8BF5" },
  approvals: { accent: "#E879F9" },
  users: { accent: "#22D3EE", fill: "#155E75" },
  organization: { accent: "#A78BFA", fill: "#5B21B6" },
  reports: { accent: "#818CF8", fill: "#3730A3" },
  settings: { accent: "#94A3B8" },
  profile: { accent: "#60A5FA" },
  notes: { accent: "#38BDF8" },
  analysis: { accent: "#FB923C" },
  success: { accent: "#4ADE80", fill: "#14532D" },
  warning: { accent: "#FBBF24" },
  danger: { accent: "#F87171" },
  neutral: { accent: "#8E9AB8" },
} as const satisfies Record<string, SectionTone>;

export type SectionToneKey = keyof typeof SECTION_TONES;
