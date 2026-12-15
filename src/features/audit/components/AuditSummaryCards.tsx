import { CalendarDays, Trash2, Users } from "lucide-react";

import { IconBadge, type IconBadgeTone } from "@/shared/components";

type AuditSummary = {
  actionsToday: number;
  activeUsers: number;
  deletions: number;
};

export function AuditSummaryCards({ summary }: { summary: AuditSummary | null }) {
  const metrics: Array<{
    label: string;
    value: number | string;
    icon: typeof CalendarDays;
    tone: IconBadgeTone;
  }> = [
    { label: "Ações hoje", value: summary?.actionsToday ?? "—", icon: CalendarDays, tone: "primary" },
    { label: "Usuários ativos", value: summary?.activeUsers ?? "—", icon: Users, tone: "success" },
    { label: "Exclusões", value: summary?.deletions ?? "—", icon: Trash2, tone: "danger" },
  ];

  const statToneClass: Record<IconBadgeTone, string> = {
    primary: "ih-stat--info",
    success: "ih-stat--success",
    warning: "ih-stat--warning",
    danger: "ih-stat--danger",
    accent: "ih-stat--info",
    neutral: "ih-stat--neutral",
  };

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {metrics.map((metric) => (
        <div
          key={metric.label}
          className={`ih-stat ${statToneClass[metric.tone]} flex items-center gap-3 rounded-xl border border-line p-3.5`}
        >
          <IconBadge icon={metric.icon} tone={metric.tone} size="md" />
          <div>
            <p className="text-xs text-ink-muted">{metric.label}</p>
            <p className="font-display text-base font-bold text-ink tabular-nums">{metric.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
