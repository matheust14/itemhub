import { RefreshCw, Users } from "lucide-react";
import React from "react";

import { Button, EmptyState, Select, Skeleton, TableSkeleton } from "@/shared/components";

import type { AdminUser, AppRole } from "../services/adminUsers.js";
import { formatLastAccess, ROLE_LABELS } from "../utils/adminUserDisplay.js";
import { RoleBadge, StatusBadge, UserActions, UserCard, UserIdentity } from "./AdminUserPresentation.js";

interface AdminUsersResultsProps {
  users: AdminUser[];
  currentUid?: string;
  isMobile: boolean;
  loading: boolean;
  loadError: string;
  isSuperAdmin: boolean;
  roleOptions: AppRole[];
  canManageRole: (entry: AdminUser) => boolean;
  canManageAccess: (entry: AdminUser) => boolean;
  onRetry: () => void;
  onRoleChange: (entry: AdminUser, role: AppRole) => void;
  onBlock: (entry: AdminUser, blocked: boolean) => void;
  onRemove: (entry: AdminUser) => void;
}

export const AdminUsersResults: React.FC<AdminUsersResultsProps> = ({
  users,
  currentUid,
  isMobile,
  loading,
  loadError,
  isSuperAdmin,
  roleOptions,
  canManageRole,
  canManageAccess,
  onRetry,
  onRoleChange,
  onBlock,
  onRemove,
}) => {
  if (loading) {
    return isMobile ? (
      <div className="space-y-3">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-28 w-full rounded-xl" />
        ))}
      </div>
    ) : (
      <TableSkeleton rows={5} columns={6} />
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-danger/30 bg-danger/5 p-6 text-center">
        <p className="text-sm text-danger font-medium">{loadError}</p>
        <Button className="mt-4" variant="outline" onClick={onRetry}>
          <RefreshCw className="h-4 w-4" /> Tentar novamente
        </Button>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <EmptyState
        icon={<Users className="w-5 h-5" />}
        title="Nenhum usuário encontrado"
        description="Ajuste os filtros aplicados ou navegue entre as páginas."
      />
    );
  }

  if (isMobile) {
    return (
      <div className="space-y-3">
        {users.map((entry) => (
          <UserCard
            key={entry.uid}
            entry={entry}
            isCurrent={entry.uid === currentUid}
            canManageRole={canManageRole(entry)}
            canManageAccess={canManageAccess(entry)}
            isSuperAdmin={isSuperAdmin}
            onRole={(role) => onRoleChange(entry, role)}
            onBlock={(blocked) => onBlock(entry, blocked)}
            onRemove={() => onRemove(entry)}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full text-left text-xs">
        <thead className="bg-surface-muted/70 text-[11px] font-semibold uppercase tracking-wider text-ink-muted border-b border-line">
          <tr>
            <th className="px-4 py-3">Usuário</th>
            <th className="px-4 py-3">Papel</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3">Último acesso</th>
            <th className="px-4 py-3">Alterado por</th>
            <th className="px-4 py-3 text-right">Ações</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {users.map((entry) => (
            <tr
              key={entry.uid}
              className={`text-ink-secondary hover:bg-surface-muted/40 motion-fast ${
                entry.uid === currentUid ? "bg-primary/5" : ""
              }`}
            >
              <td className="px-4 py-3.5">
                <UserIdentity entry={entry} isCurrent={entry.uid === currentUid} />
              </td>
              <td className="px-4 py-3.5">
                {canManageRole(entry) && !entry.removed ? (
                  <Select
                    aria-label={`Papel de ${entry.displayName}`}
                    className="min-w-[140px]"
                    value={entry.role}
                    onChange={(event) => onRoleChange(entry, event.target.value as AppRole)}
                  >
                    {roleOptions.map((role) => (
                      <option key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <RoleBadge role={entry.role} />
                )}
              </td>
              <td className="px-4 py-3.5">
                <StatusBadge entry={entry} />
              </td>
              <td className="px-4 py-3.5 tabular-nums">{formatLastAccess(entry.lastAccess)}</td>
              <td className="px-4 py-3.5">{entry.roleChangedByName || entry.blockedChangedByName || "—"}</td>
              <td className="px-4 py-3.5">
                <div className="flex justify-end">
                  <UserActions
                    entry={entry}
                    canManageAccess={canManageAccess(entry)}
                    isSuperAdmin={isSuperAdmin}
                    onBlock={(blocked) => onBlock(entry, blocked)}
                    onRemove={() => onRemove(entry)}
                  />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
