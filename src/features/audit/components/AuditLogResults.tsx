import type { AuditLog } from "@/shared/types";

import { AuditLogCard } from "./AuditLogCard.js";

export function AuditLogResults({
  logs,
  compact,
  expandedLogId,
  existingTargets,
  onToggleExpanded,
}: {
  logs: AuditLog[];
  compact: boolean;
  expandedLogId: string | null;
  existingTargets: Set<string>;
  onToggleExpanded: (logId: string) => void;
}) {
  return (
    <div
      className={`overflow-y-auto pr-1 ${compact ? "max-h-[55dvh] space-y-2.5" : "max-h-[65dvh] space-y-3"}`}
    >
      {logs.map((log) => (
        <AuditLogCard
          key={log.id}
          log={log}
          compact={compact}
          isExpanded={expandedLogId === log.id}
          itemTargetExists={existingTargets.has(`Item:${log.entityId}`)}
          userTargetExists={existingTargets.has(`User:${log.entityId}`)}
          onToggleExpanded={() => onToggleExpanded(log.id)}
        />
      ))}
    </div>
  );
}
