import { UserX } from "lucide-react";

import { can } from "@/core/security";
import { Button, Select } from "@/shared/components";

import type { AdminUser, AppRole } from "../services/adminUsers.js";
import { formatLastAccess, getUserInitials, ROLE_LABELS, ROLE_OPTIONS } from "../utils/adminUserDisplay.js";

export function UserIdentity({ entry }: { entry: AdminUser }) {
  return (
    <div className="flex min-w-48 items-center gap-3">
      {entry.photoURL ? (
        <img
          src={entry.photoURL}
          alt=""
          className="h-9 w-9 rounded-full object-cover border border-line"
          loading="lazy"
        />
      ) : (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary-text">
          {getUserInitials(entry.displayName)}
        </span>
      )}
      <span className="min-w-0">
        <strong className="block truncate text-sm font-semibold text-ink">{entry.displayName}</strong>
        <span className="block truncate text-xs text-ink-muted">{entry.email}</span>
      </span>
    </div>
  );
}

export function RoleBadge({ role }: { role: AppRole }) {
  const styles: Record<AppRole, string> = {
    VIEWER: "border-line bg-surface-muted text-ink-secondary",
    USER: "border-primary/20 bg-primary/10 text-primary-text",
    MODERATOR: "border-accent/20 bg-accent/10 text-accent",
    ADMIN: "border-warning/25 bg-warning/10 text-warning",
    SUPER_ADMIN: "border-danger/25 bg-danger/10 text-danger",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium whitespace-nowrap ${styles[role]}`}
    >
      {ROLE_LABELS[role]}
    </span>
  );
}

export function StatusBadge({ entry }: { entry: AdminUser }) {
  if (entry.removed) {
    return (
      <span className="inline-flex rounded-full border border-line bg-surface-muted px-2.5 py-1 text-xs font-medium text-ink-muted">
        Removido
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${
        entry.active
          ? "border-success/20 bg-success/10 text-success"
          : "border-danger/20 bg-danger/10 text-danger"
      }`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${entry.active ? "bg-success-solid" : "bg-danger-solid"}`}
        aria-hidden="true"
      />
      {entry.active ? "Ativo" : "Bloqueado"}
    </span>
  );
}

export function UserActions({
  entry,
  canManageAccess,
  isSuperAdmin,
  onBlock,
  onRemove,
}: {
  entry: AdminUser;
  canManageAccess: boolean;
  isSuperAdmin: boolean;
  onBlock: (blocked: boolean) => void;
  onRemove: () => void;
}) {
  if (!canManageAccess || entry.removed) return <span className="text-ink-muted">—</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      <Button
        variant={entry.active ? "outline" : "secondary"}
        size="sm"
        onClick={() => onBlock(entry.active)}
      >
        <UserX className="h-3.5 w-3.5" />
        {entry.active ? "Bloquear" : "Liberar"}
      </Button>
      {isSuperAdmin && (
        <Button variant="danger" size="sm" onClick={onRemove}>
          Remover
        </Button>
      )}
    </div>
  );
}

export function UserCard({
  entry,
  canManageRole,
  canManageAccess,
  isSuperAdmin,
  onRole,
  onBlock,
  onRemove,
}: {
  entry: AdminUser;
  canManageRole: boolean;
  canManageAccess: boolean;
  isSuperAdmin: boolean;
  onRole: (role: AppRole) => void;
  onBlock: (blocked: boolean) => void;
  onRemove: () => void;
}) {
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface-muted/40 p-4">
      <div className="flex items-start justify-between gap-2">
        <UserIdentity entry={entry} />
        <StatusBadge entry={entry} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RoleBadge role={entry.role} />
        <span className="text-xs text-ink-muted tabular-nums">
          Acesso: {formatLastAccess(entry.lastAccess)}
        </span>
      </div>
      {entry.roleChangedByName && (
        <p className="text-xs text-ink-muted">Papel alterado por {entry.roleChangedByName}</p>
      )}
      {!entry.roleChangedByName && entry.blockedChangedByName && (
        <p className="text-xs text-ink-muted">Acesso alterado por {entry.blockedChangedByName}</p>
      )}
      {canManageRole && !entry.removed && (
        <Select
          aria-label={`Papel de ${entry.displayName}`}
          value={entry.role}
          onChange={(event) => onRole(event.target.value as AppRole)}
        >
          {ROLE_OPTIONS.filter((role) => isSuperAdmin || !can(role, "managePermissions")).map((role) => (
            <option key={role} value={role}>
              {ROLE_LABELS[role]}
            </option>
          ))}
        </Select>
      )}
      <UserActions
        entry={entry}
        canManageAccess={canManageAccess}
        isSuperAdmin={isSuperAdmin}
        onBlock={onBlock}
        onRemove={onRemove}
      />
    </div>
  );
}
