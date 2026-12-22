import { MoreVertical, UserX } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { can } from "@/core/security";
import { Button, Select } from "@/shared/components";

import type { AdminUser, AppRole } from "../services/adminUsers.js";
import { formatLastAccess, getUserInitials, ROLE_LABELS, ROLE_OPTIONS } from "../utils/adminUserDisplay.js";

export function UserIdentity({ entry, isCurrent }: { entry: AdminUser; isCurrent?: boolean }) {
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
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-white shadow-ih-xs ring-1 ring-black/5">
          {getUserInitials(entry.displayName)}
        </span>
      )}
      <span className="min-w-0">
        <strong className="block truncate text-sm font-semibold text-ink">
          {entry.displayName}
          {isCurrent && (
            <span className="ml-1.5 inline-flex rounded-full bg-primary/10 px-1.5 py-0.5 align-middle text-[10px] font-semibold text-primary-text">
              Você
            </span>
          )}
        </strong>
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
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  if (!canManageAccess || entry.removed) return <span className="text-ink-muted">—</span>;

  return (
    <div ref={rootRef} className="relative inline-flex">
      <Button
        variant="ghost"
        size="sm"
        aria-label={`Ações de ${entry.displayName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <MoreVertical className="h-4 w-4" />
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-1 min-w-40 overflow-hidden rounded-xl border border-line bg-surface p-1 shadow-ih-md"
        >
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-ink hover:bg-surface-muted motion-fast"
            onClick={() => {
              setOpen(false);
              onBlock(entry.active);
            }}
          >
            <UserX className="h-3.5 w-3.5" />
            {entry.active ? "Bloquear" : "Liberar"}
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              role="menuitem"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-danger hover:bg-danger/10 motion-fast"
              onClick={() => {
                setOpen(false);
                onRemove();
              }}
            >
              <UserX className="h-3.5 w-3.5" />
              Remover
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function UserCard({
  entry,
  isCurrent,
  canManageRole,
  canManageAccess,
  isSuperAdmin,
  onRole,
  onBlock,
  onRemove,
}: {
  entry: AdminUser;
  isCurrent?: boolean;
  canManageRole: boolean;
  canManageAccess: boolean;
  isSuperAdmin: boolean;
  onRole: (role: AppRole) => void;
  onBlock: (blocked: boolean) => void;
  onRemove: () => void;
}) {
  return (
    <div
      className={`space-y-3 rounded-2xl border p-4 ${
        isCurrent ? "border-primary/30 bg-primary/5" : "border-line bg-surface-muted/40"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <UserIdentity entry={entry} isCurrent={isCurrent} />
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
