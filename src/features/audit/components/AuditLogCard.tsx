import { ExternalLink } from "lucide-react";
import React from "react";
import { Link } from "react-router-dom";

import type { AuditLog } from "@/shared/types";

function relativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diffMin = Math.floor((Date.now() - then) / 60000);
  if (diffMin < 1) return "agora mesmo";
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `há ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) return `há ${diffD} d`;
  return new Date(iso).toLocaleDateString("pt-BR");
}

const actionTones: Record<string, string> = {
  CREATE: "border-success/25 bg-success/10 text-success",
  UPDATE: "border-warning/25 bg-warning/10 text-warning",
  DELETE: "border-danger/25 bg-danger/10 text-danger",
  STOCK_MOVEMENT: "border-primary/25 bg-primary/10 text-primary-text",
  ROLE_CHANGE: "border-accent/25 bg-accent/10 text-accent",
  BLOCK: "border-danger/25 bg-danger/10 text-danger",
  UNBLOCK: "border-success/25 bg-success/10 text-success",
  USER_REMOVAL: "border-danger/25 bg-danger/10 text-danger",
  LOGIN: "border-line bg-surface-muted text-ink-secondary",
  LOGIN_REQUEST: "border-primary/25 bg-primary/10 text-primary-text",
  ACCESS_APPROVED: "border-success/25 bg-success/10 text-success",
  ACCESS_REJECTED: "border-danger/25 bg-danger/10 text-danger",
  EXPORT: "border-accent/25 bg-accent/10 text-accent",
  RESET: "border-danger/25 bg-danger/10 text-danger",
};

interface AuditLogCardProps {
  log: AuditLog;
  compact: boolean;
  isExpanded: boolean;
  itemTargetExists: boolean;
  userTargetExists: boolean;
  onToggleExpanded: () => void;
}

export const AuditLogCard: React.FC<AuditLogCardProps> = ({
  log,
  compact,
  isExpanded,
  itemTargetExists,
  userTargetExists,
  onToggleExpanded,
}) => (
  <article
    className={`relative border border-line bg-surface-muted/40 hover:bg-surface-muted/70 motion-fast ${
      compact ? "rounded-xl p-3.5" : "rounded-2xl p-4"
    }`}
  >
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <span
          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
            actionTones[log.action] || "border-line bg-surface text-ink-secondary"
          }`}
        >
          {log.action.replace(/_/g, " ")}
        </span>
        <h3 className="mt-2 text-xs font-semibold text-ink">{log.entity}</h3>
      </div>
      <time
        className="shrink-0 text-right text-[11px] text-ink-muted tabular-nums"
        title={new Date(log.createdAt).toLocaleString("pt-BR")}
        dateTime={log.createdAt}
      >
        {relativeTime(log.createdAt)}
      </time>
    </div>

    <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{log.details}</p>

    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-line pt-2.5 text-[11px] text-ink-muted">
      <span className="font-medium text-ink-secondary">{log.userName || "Usuário desconhecido"}</span>
      <span>·</span>
      <span>{log.userRole || "—"}</span>
      {log.entityId && <span className="ml-auto font-mono text-ink-muted">{log.entityId}</span>}
    </div>

    {(itemTargetExists || userTargetExists) && (
      <div className="mt-2 flex gap-4">
        {itemTargetExists && (
          <Link
            to={`/items/${encodeURIComponent(log.entityId)}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
          >
            Abrir item <ExternalLink className="h-3 w-3" />
          </Link>
        )}
        {userTargetExists && (
          <Link
            to={`/admin/users?uid=${encodeURIComponent(log.entityId)}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary-text hover:underline"
          >
            Abrir usuário <ExternalLink className="h-3 w-3" />
          </Link>
        )}
      </div>
    )}

    {!!log.changes?.length && (
      <div className="mt-2.5">
        <button
          type="button"
          className="text-xs font-medium text-primary-text hover:underline underline-offset-2"
          aria-expanded={isExpanded}
          onClick={onToggleExpanded}
        >
          {isExpanded ? "Ocultar alterações" : `Ver ${log.changes.length} alterações`}
        </button>
        {isExpanded && (
          <ul className="mt-2 space-y-1 rounded-xl bg-surface border border-line p-3 text-xs">
            {log.changes.map((change, changeIndex) => (
              <li key={`${log.id}-${change.field}-${changeIndex}`} className="text-ink-secondary">
                <strong className="text-ink">{change.field}</strong>: {change.before || "—"} →{" "}
                {change.after || "—"}
              </li>
            ))}
          </ul>
        )}
      </div>
    )}
  </article>
);
