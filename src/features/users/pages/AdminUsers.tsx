import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { RefreshCw, Search, Shield, Users, UserX } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { APP_ROLES, can } from "@/core/security";
import { useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
  TableSkeleton,
  useConfirm,
  useToast,
} from "@/shared/components";

import {
  type AdminUser,
  type AppRole,
  getAdminUser,
  removeUserAccess,
  setUserBlocked,
  subscribeAdminUsers,
  updateUserRole,
  type UserStatusFilter,
} from "../services/adminUsers.js";

type UserAction =
  | { type: "ROLE"; user: AdminUser; role: AppRole }
  | { type: "BLOCK"; user: AdminUser; blocked: boolean }
  | { type: "REMOVE"; user: AdminUser };

const ROLE_LABELS: Record<AppRole, string> = {
  VIEWER: "Visualizador",
  USER: "Colaborador",
  MODERATOR: "Moderador",
  ADMIN: "Administrador",
  SUPER_ADMIN: "Super admin",
};
const ROLE_OPTIONS: AppRole[] = [...APP_ROLES];
const PAGE_SIZE = 20;

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || "")
      .join("")
      .toUpperCase() || "?"
  );
}

function lastAccess(value: string | null): string {
  return value ? new Date(value).toLocaleString("pt-BR") : "Nunca";
}

function actionCopy(action: UserAction): {
  title: string;
  description: React.ReactNode;
  button: string;
  danger: boolean;
} {
  if (action.type === "ROLE") {
    return {
      title: "Alterar papel do usuário",
      description: (
        <>
          Usuário afetado: <strong className="text-ink">{action.user.displayName}</strong> (
          {action.user.email}).
          <br />
          Papel:{" "}
          <strong className="text-ink">
            {ROLE_LABELS[action.user.role]} → {ROLE_LABELS[action.role]}
          </strong>
          .<br />A alteração será aplicada em tempo real nesta sessão, sem precisar sair e entrar novamente.
        </>
      ),
      button: "Alterar papel",
      danger: false,
    };
  }
  if (action.type === "BLOCK") {
    return {
      title: action.blocked ? "Bloquear acesso" : "Desbloquear acesso",
      description: (
        <>
          Usuário afetado: <strong className="text-ink">{action.user.displayName}</strong> (
          {action.user.email}).
          <br />
          Papel:{" "}
          <strong className="text-ink">
            {ROLE_LABELS[action.user.role]} → {ROLE_LABELS[action.user.role]}
          </strong>
          .<br />
          Status:{" "}
          <strong className="text-ink">{action.blocked ? "Ativo → Bloqueado" : "Bloqueado → Ativo"}</strong>.
          <br />
          {action.blocked
            ? "O acesso será bloqueado e as sessões existentes serão revogadas."
            : "O acesso será liberado; o usuário poderá entrar novamente."}
        </>
      ),
      button: action.blocked ? "Bloquear usuário" : "Desbloquear usuário",
      danger: action.blocked,
    };
  }
  return {
    title: "Remover acesso do usuário",
    description: (
      <>
        Usuário afetado: <strong className="text-ink">{action.user.displayName}</strong> ({action.user.email}
        ).
        <br />
        Papel:{" "}
        <strong className="text-ink">
          {ROLE_LABELS[action.user.role]} → {ROLE_LABELS[action.user.role]}
        </strong>
        .<br />
        Status:{" "}
        <strong className="text-ink">
          {action.user.active ? "Ativo → Removido" : "Bloqueado → Removido"}
        </strong>
        .<br />A conta será removida do Firebase Authentication, as sessões serão revogadas e a auditoria será
        mantida.
      </>
    ),
    button: "Remover acesso",
    danger: true,
  };
}

export const AdminUsers: React.FC = () => {
  const [searchParams] = useSearchParams();
  const selectedUid = searchParams.get("uid") || "";
  const { user: currentUser, role: currentRole } = useAuth();
  const { isMobile } = useDevice();
  const { showToast } = useToast();
  const { confirm, dialog } = useConfirm();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<AppRole | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<UserStatusFilter>("ALL");
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [pageCursors, setPageCursors] = useState<Array<QueryDocumentSnapshot<DocumentData> | null>>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    if (selectedUid) {
      let active = true;
      getAdminUser(selectedUid)
        .then((entry) => {
          if (!active) return;
          setUsers(entry ? [entry] : []);
          setLastVisible(null);
          setHasMore(false);
          setLoading(false);
        })
        .catch((error) => {
          if (!active) return;
          console.error("Falha ao carregar o usuário vinculado à auditoria:", error);
          setLoadError("Não foi possível carregar o usuário selecionado.");
          setLoading(false);
        });
      return () => {
        active = false;
      };
    }

    const unsubscribe = subscribeAdminUsers(
      { role: roleFilter, status: statusFilter },
      PAGE_SIZE,
      cursor,
      (page) => {
        setUsers(page.users);
        setLastVisible(page.lastVisible);
        setHasMore(page.hasMore);
        setLoading(false);
      },
      (error) => {
        console.error("Falha ao carregar os usuários:", error);
        setLoadError("Não foi possível carregar os usuários. Verifique sua conexão e tente novamente.");
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [cursor, refreshKey, roleFilter, selectedUid, statusFilter]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPageCursors([]);
      setCursor(null);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return users;
    return users.filter(
      (entry) =>
        entry.uid.toLocaleLowerCase("pt-BR").includes(term) ||
        entry.displayName.toLocaleLowerCase("pt-BR").includes(term) ||
        entry.email.toLocaleLowerCase("pt-BR").includes(term)
    );
  }, [search, users]);

  const canManageRole = (entry: AdminUser) =>
    entry.active &&
    !entry.removed &&
    entry.status === "APPROVED" &&
    can(currentRole, "managePermissions") &&
    (can(currentRole, "manageAdmins")
      ? entry.role !== "SUPER_ADMIN" && entry.uid !== currentUser?.uid
      : !can(entry.role, "managePermissions") && entry.uid !== currentUser?.uid);
  const canManageAccess = (entry: AdminUser) =>
    !entry.removed &&
    entry.status !== "REMOVED" &&
    can(currentRole, "managePermissions") &&
    (can(currentRole, "manageAdmins")
      ? entry.role !== "SUPER_ADMIN" && entry.uid !== currentUser?.uid
      : !can(entry.role, "managePermissions") && entry.uid !== currentUser?.uid);
  const canManageAdmins = can(currentRole, "manageAdmins");

  const changePage = (direction: "next" | "previous") => {
    if (direction === "next" && lastVisible && hasMore) {
      setPageCursors((previous) => [...previous, lastVisible]);
      setCursor(lastVisible);
    } else if (direction === "previous") {
      const previous = pageCursors.slice(0, -1);
      setPageCursors(previous);
      setCursor(previous.length ? previous[previous.length - 1] : null);
    }
  };

  const undoAction = async (action: Exclude<UserAction, { type: "REMOVE" }>) => {
    try {
      if (action.type === "ROLE") {
        await updateUserRole(action.user.uid, action.user.role);
        showToast(`Papel de ${action.user.displayName} restaurado.`, "success");
      } else {
        await setUserBlocked(action.user.uid, !action.blocked);
        showToast(
          action.blocked
            ? `Acesso de ${action.user.displayName} liberado.`
            : `Acesso de ${action.user.displayName} bloqueado.`,
          "success"
        );
      }
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível desfazer a ação.", "error");
    }
  };

  const executeAction = async (action: UserAction) => {
    if (action.type === "ROLE" && action.role === action.user.role) return;
    const copy = actionCopy(action);
    await confirm({
      title: copy.title,
      description: copy.description,
      confirmText: copy.button,
      variant: copy.danger ? "danger" : "primary",
      requiredText: action.type === "REMOVE" ? "REMOVER" : undefined,
      onConfirm: async () => {
        if (action.type === "ROLE") {
          await updateUserRole(action.user.uid, action.role);
          showToast("Papel do usuário atualizado.", "success", {
            label: "Desfazer",
            onClick: () => undoAction(action),
          });
        } else if (action.type === "BLOCK") {
          await setUserBlocked(action.user.uid, action.blocked);
          showToast(
            action.blocked ? "Acesso do usuário bloqueado." : "Acesso do usuário liberado.",
            "success",
            {
              label: "Desfazer",
              onClick: () => undoAction(action),
            }
          );
        } else {
          await removeUserAccess(action.user.uid);
          showToast("Acesso do usuário removido. A auditoria foi preservada.", "success");
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 font-display text-lg font-bold text-ink">
            <Shield className="h-5 w-5 text-primary-text" />
            Usuários e permissões
          </h1>
          <p className="text-xs text-ink-secondary">
            Gerencie os papéis de acesso. Todas as alterações são registradas na auditoria.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            aria-label="Buscar usuário por nome ou e-mail"
            placeholder="Buscar por nome ou e-mail..."
            icon={<Search className="w-4 h-4" />}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            aria-label="Filtrar por papel"
            value={roleFilter}
            onChange={(event) => {
              setRoleFilter(event.target.value as AppRole | "ALL");
              setPageCursors([]);
              setCursor(null);
            }}
          >
            <option value="ALL">Todos os papéis</option>
            {ROLE_OPTIONS.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filtrar por status"
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value as UserStatusFilter);
              setPageCursors([]);
              setCursor(null);
            }}
          >
            <option value="ALL">Todos os status</option>
            <option value="ACTIVE">Ativos</option>
            <option value="BLOCKED">Bloqueados</option>
          </Select>
        </div>

        {loading ? (
          isMobile ? (
            <div className="space-y-3">
              {Array.from({ length: 4 }, (_, i) => (
                <Skeleton key={i} className="h-28 w-full rounded-xl" />
              ))}
            </div>
          ) : (
            <TableSkeleton rows={5} columns={6} />
          )
        ) : loadError ? (
          <div className="rounded-xl border border-danger/30 bg-danger/5 p-6 text-center">
            <p className="text-sm text-danger font-medium">{loadError}</p>
            <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>
              <RefreshCw className="h-4 w-4" /> Tentar novamente
            </Button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={<Users className="w-5 h-5" />}
            title="Nenhum usuário encontrado"
            description="Ajuste os filtros aplicados ou navegue entre as páginas."
          />
        ) : isMobile ? (
          <div className="space-y-3">
            {filteredUsers.map((entry) => (
              <UserCard
                key={entry.uid}
                entry={entry}
                canManageRole={canManageRole(entry)}
                canManageAccess={canManageAccess(entry)}
                isSuperAdmin={canManageAdmins}
                onRole={(role) => void executeAction({ type: "ROLE", user: entry, role })}
                onBlock={(blocked) => void executeAction({ type: "BLOCK", user: entry, blocked })}
                onRemove={() => void executeAction({ type: "REMOVE", user: entry })}
              />
            ))}
          </div>
        ) : (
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
                {filteredUsers.map((entry) => (
                  <tr key={entry.uid} className="text-ink-secondary hover:bg-surface-muted/40 motion-fast">
                    <td className="px-4 py-3.5">
                      <UserIdentity entry={entry} />
                    </td>
                    <td className="px-4 py-3.5">
                      {canManageRole(entry) && !entry.removed ? (
                        <Select
                          aria-label={`Papel de ${entry.displayName}`}
                          className="min-w-[140px]"
                          value={entry.role}
                          onChange={(event) =>
                            void executeAction({
                              type: "ROLE",
                              user: entry,
                              role: event.target.value as AppRole,
                            })
                          }
                        >
                          {ROLE_OPTIONS.filter(
                            (role) => canManageAdmins || !can(role, "managePermissions")
                          ).map((role) => (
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
                    <td className="px-4 py-3.5 tabular-nums">{lastAccess(entry.lastAccess)}</td>
                    <td className="px-4 py-3.5">
                      {entry.roleChangedByName || entry.blockedChangedByName || "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex justify-end">
                        <UserActions
                          entry={entry}
                          canManageAccess={canManageAccess(entry)}
                          isSuperAdmin={canManageAdmins}
                          onBlock={(blocked) => void executeAction({ type: "BLOCK", user: entry, blocked })}
                          onRemove={() => void executeAction({ type: "REMOVE", user: entry })}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-line pt-4 text-xs text-ink-secondary">
          <Button
            variant="outline"
            size="sm"
            disabled={pageCursors.length === 0 || loading}
            onClick={() => changePage("previous")}
          >
            Página anterior
          </Button>
          <span className="tabular-nums font-medium">Página {pageCursors.length + 1}</span>
          <Button
            variant="outline"
            size="sm"
            disabled={!hasMore || loading}
            onClick={() => changePage("next")}
          >
            Próxima página
          </Button>
        </div>
      </Card>

      {dialog}
    </div>
  );
};

function UserIdentity({ entry }: { entry: AdminUser }) {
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
          {initials(entry.displayName)}
        </span>
      )}
      <span className="min-w-0">
        <strong className="block truncate text-sm font-semibold text-ink">{entry.displayName}</strong>
        <span className="block truncate text-xs text-ink-muted">{entry.email}</span>
      </span>
    </div>
  );
}

function RoleBadge({ role }: { role: AppRole }) {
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

function StatusBadge({ entry }: { entry: AdminUser }) {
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

function UserActions({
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

function UserCard({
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
        <span className="text-xs text-ink-muted tabular-nums">Acesso: {lastAccess(entry.lastAccess)}</span>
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
