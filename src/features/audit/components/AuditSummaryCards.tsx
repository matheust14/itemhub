import { CalendarDays, Trash2, Users } from "lucide-react";

import { KpiTile } from "@/shared/components";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

type AuditSummary = {
  actionsToday: number;
  activeUsers: number;
  deletions: number;
};

const ACCENT = SECTION_TONES.audit.accent;
const ACCENT_FILL = "#9A3412";

export function AuditSummaryCards({ summary }: { summary: AuditSummary | null }) {
  return (
    <div className="ih-kpi-grid ih-kpi-grid--3">
      <KpiTile
        label="Ações hoje"
        value={summary?.actionsToday ?? "—"}
        icon={<CalendarDays size={20} strokeWidth={1.7} />}
        accent={ACCENT}
        fill={ACCENT_FILL}
      />
      <KpiTile
        label="Usuários"
        value={summary?.activeUsers ?? "—"}
        icon={<Users size={20} strokeWidth={1.7} />}
        accent={ACCENT}
        fill={ACCENT_FILL}
      />
      <KpiTile
        label="Exclusões"
        value={summary?.deletions ?? "—"}
        icon={<Trash2 size={20} strokeWidth={1.7} />}
        accent="#F87171"
      />
    </div>
  );
}
