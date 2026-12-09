import { CalendarDays, Trash2, Users } from "lucide-react";

type AuditSummary = {
  actionsToday: number;
  activeUsers: number;
  deletions: number;
};

export function AuditSummaryCards({ summary }: { summary: AuditSummary | null }) {
  const metrics = [
    {
      label: "Ações hoje",
      value: summary?.actionsToday ?? "—",
      icon: CalendarDays,
      color: "text-primary-text bg-primary/10",
    },
    {
      label: "Usuários ativos",
      value: summary?.activeUsers ?? "—",
      icon: Users,
      color: "text-success bg-success/10",
    },
    {
      label: "Exclusões",
      value: summary?.deletions ?? "—",
      icon: Trash2,
      color: "text-danger bg-danger/10",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {metrics.map((metric) => (
        <div
          key={metric.label}
          className="flex items-center gap-3 rounded-xl border border-line bg-surface-muted/50 p-3.5"
        >
          <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${metric.color}`}>
            <metric.icon className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs text-ink-muted">{metric.label}</p>
            <p className="font-display text-base font-bold text-ink tabular-nums">{metric.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
