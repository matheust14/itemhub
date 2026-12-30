import type { LucideIcon } from "lucide-react";
import React from "react";

import { IconBadge, type IconBadgeAppearance, type IconBadgeSize, type IconBadgeTone } from "./iconBadge.js";

interface SectionCardHeaderProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  tone?: IconBadgeTone;
  iconSize?: IconBadgeSize;
  /** "soft" apenas para seções de IA; o padrão é o sólido. */
  iconAppearance?: IconBadgeAppearance;
  action?: React.ReactNode;
  className?: string;
}

export const SectionCardHeader: React.FC<SectionCardHeaderProps> = ({
  icon,
  title,
  description,
  tone = "primary",
  iconSize = "md",
  iconAppearance = "solid",
  action,
  className = "",
}) => (
  <div
    className={`flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6 ${className}`}
  >
    <div className="flex min-w-0 items-center gap-3">
      <IconBadge icon={icon} tone={tone} size={iconSize} appearance={iconAppearance} />
      <div className="min-w-0">
        <h2 className="font-display text-base font-semibold text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-ink-secondary">{description}</p>}
      </div>
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);
