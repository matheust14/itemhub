import { Chrome, Mail } from "lucide-react";
import React from "react";

import { DeviceSwitch } from "@/device/DeviceContext.js";
import { Card } from "@/shared/components";

import { type AccessRequest, fullDate, relativeDate } from "../services/accessRequests.js";

interface AccessRequestResultsProps {
  entries: AccessRequest[];
  selectedIds: string[];
  onToggleSelected: (id: string) => void;
  renderActions: (entry: AccessRequest) => React.ReactNode;
  /** Cor de destaque da seção para a moldura da tabela desktop. */
  accent?: string;
}

function RequestIdentity({ entry }: { entry: AccessRequest }) {
  return (
    <div className="flex min-w-0 items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-muted border border-line text-xs font-bold text-primary-text">
        {entry.photoURL ? (
          <img src={entry.photoURL} alt="" className="h-full w-full object-cover" />
        ) : (
          entry.displayName
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0] || "")
            .join("")
            .toUpperCase()
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">{entry.displayName}</p>
        <p className="truncate text-xs text-ink-secondary">{entry.email}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
          {entry.provider === "google" ? (
            <span className="inline-flex items-center gap-1">
              <Chrome className="h-3 w-3" aria-hidden="true" /> Google
            </span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3 w-3" aria-hidden="true" /> E-mail
            </span>
          )}
          <span aria-hidden="true">·</span>
          <time title={fullDate(entry.requestedAt)}>Solicitou {relativeDate(entry.requestedAt)}</time>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            {entry.requestCount} tentativa{entry.requestCount === 1 ? "" : "s"}
          </span>
        </div>
      </div>
    </div>
  );
}

export const AccessRequestResults: React.FC<AccessRequestResultsProps> = ({
  entries,
  selectedIds,
  onToggleSelected,
  renderActions,
  accent,
}) => {
  const requests = (
    <div className="space-y-3">
      {entries.map((entry) => (
        <Card key={entry.id} className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              {entry.status === "PENDING" && (
                <input
                  type="checkbox"
                  aria-label={`Selecionar ${entry.displayName}`}
                  checked={selectedIds.includes(entry.id)}
                  onChange={() => onToggleSelected(entry.id)}
                  className="mt-3 h-4 w-4 accent-primary rounded"
                />
              )}
              <RequestIdentity entry={entry} />
            </div>
            <div className="pl-7 lg:pl-0">{renderActions(entry)}</div>
          </div>
        </Card>
      ))}
    </div>
  );

  const desktopTable = (
    <div
      className="overflow-x-auto rounded-[18px] border bg-surface shadow-ih-sm"
      style={accent ? { borderColor: `${accent}73` } : undefined}
    >
      <table className="w-full min-w-[760px] text-left text-xs">
        <thead className="bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-b border-line">
          <tr>
            <th className="px-4 py-3">Pessoa</th>
            <th className="px-4 py-3">Solicitação</th>
            <th className="px-4 py-3 text-right">Tentativas</th>
            <th className="px-4 py-3">Decisão / ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {entries.map((entry) => (
            <tr key={entry.id} className="hover:bg-surface-muted/40 motion-fast">
              <td className="px-4 py-3.5">
                <div className="flex items-center gap-3">
                  {entry.status === "PENDING" && (
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${entry.displayName}`}
                      checked={selectedIds.includes(entry.id)}
                      onChange={() => onToggleSelected(entry.id)}
                      className="h-4 w-4 accent-primary rounded"
                    />
                  )}
                  <RequestIdentity entry={entry} />
                </div>
              </td>
              <td className="px-4 py-3.5 text-ink-secondary" title={fullDate(entry.requestedAt)}>
                {relativeDate(entry.requestedAt)}
              </td>
              <td className="px-4 py-3.5 text-right font-medium text-ink tabular-nums">
                {entry.requestCount}
              </td>
              <td className="px-4 py-3.5">{renderActions(entry)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return <DeviceSwitch mobile={requests} desktop={desktopTable} />;
};
