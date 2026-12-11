import type { LucideIcon } from "lucide-react";
import React from "react";

export type IconBadgeTone = "primary" | "success" | "warning" | "danger" | "accent" | "neutral";
export type IconBadgeSize = "sm" | "md" | "lg";
export type IconBadgeAppearance = "solid" | "soft";

const solidTones: Record<IconBadgeTone, string> = {
  primary: "bg-primary",
  success: "bg-success-solid",
  warning: "bg-warning-solid",
  danger: "bg-danger-solid",
  accent: "bg-accent",
  neutral: "bg-ink-secondary",
};

const softTones: Record<IconBadgeTone, string> = {
  primary: "bg-primary/10 text-primary-text",
  success: "bg-success/10 text-success",
  warning: "bg-warning/10 text-warning",
  danger: "bg-danger/10 text-danger",
  accent: "bg-accent/10 text-accent",
  neutral: "bg-surface-muted text-ink-secondary",
};

const sizes: Record<IconBadgeSize, { box: string; icon: string }> = {
  sm: { box: "w-8 h-8 rounded-lg", icon: "w-4 h-4" },
  md: { box: "w-9 h-9 rounded-xl", icon: "w-4 h-4" },
  lg: { box: "w-11 h-11 rounded-xl", icon: "w-5 h-5" },
};

interface IconBadgeProps {
  icon: LucideIcon;
  tone?: IconBadgeTone;
  size?: IconBadgeSize;
  /**
   * "solid" (padrão): fundo cheio com ícone branco — usar em todo o app.
   * "soft": translúcido — reservado aos painéis/cards de IA (inventory-analysis, AiStockAnalysisCard).
   */
  appearance?: IconBadgeAppearance;
  className?: string;
}

export const IconBadge: React.FC<IconBadgeProps> = ({
  icon: Icon,
  tone = "primary",
  size = "md",
  appearance = "solid",
  className = "",
}) => {
  const isSolid = appearance === "solid";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center ${sizes[size].box} ${
        isSolid ? `${solidTones[tone]} text-white shadow-ih-xs ring-1 ring-black/5` : softTones[tone]
      } ${className}`}
    >
      <Icon className={sizes[size].icon} strokeWidth={2.2} />
    </span>
  );
};
