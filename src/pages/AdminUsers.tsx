import React, { useEffect, useMemo, useState } from "react";
import { Card, Button, Input, Select, Modal, Skeleton, useToast } from "../components/UI.js";
import { useAuth } from "../hooks/useAuth.js";
import { useDevice } from "../device/DeviceContext.js";
import {
  removeUserAccess,
  setUserBlocked,
  subscribeAdminUsers,
  updateUserRole,
  type AdminUser,
  type AppRole,
  type UserStatusFilter
} from "../services/adminUsers.js";
import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { RefreshCw, Shield, UserX } from "lucide-react";

type UserAction =
  | { type: "ROLE"; user: AdminUser; role: AppRole }
  | { type: "BLOCK"; user: AdminUser; blocked: boolean }
  | { type: "REMOVE"; user: AdminUser };

const ROLE_LABELS: Record<AppRole, string> = {
  VIEWER: "Visualizador",
  USER: "Colaborador",
  MODERATOR: "Moderador",
  ADMIN: "Administrador",
  SUPER_ADMIN: "Super admin"
};
const ROLE_OPTIONS: AppRole[] = ["VIEWER", "USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"];
const PAGE_SIZE = 20;

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase() || "?";
}

function lastAccess(value: string | null): string {
  return value ? new Date(value).toLocaleString("pt-BR") : "Nunca";
}

function actionCopy(action: UserAction): { title: string; description: React.ReactNode; button: string; danger: boolean } {
  if (action.type === "ROLE") {
    return {
      title: "Alterar papel do usuário",
      description: <>O usuário <strong className="text-white">{action.user.displayName}</strong> passará de{" "}
        <strong className="text-white">{ROLE_LABELS[action.user.role]}</strong> para{" "}
        <strong className="text-white">{ROLE_LABELS[action.role]}</strong>. As permissões serão atualizadas e a sessão precisará ser renovada.</>,
      button: "Alterar papel",
      danger: false
    };
  }
  if (action.type === "BLOCK") {
    return {
      title: action.blocked ? "Bloquear acesso" : "Desbloquear acesso",
      description: <><strong className="text-white">{action.user.displayName}</strong> {action.blocked
        ? "perderá o acesso ao ItemHub e terá as sessões encerradas."
        : "poderá acessar novamente o ItemHub após entrar."}</>,
      button: action.blocked ? "Bloquear usuário" : "Desbloquear usuário",
      danger: action.blocked
    };
  }
  return {
    title: "Remover acesso do usuário",
    description: <>A conta de <strong className="text-white">{action.user.displayName}</strong> será removida do Firebase Authentication e não poderá mais entrar. O registro de auditoria será mantido.</>,
    button: "Remover acesso",
    danger: true
  };
}

export const AdminUsers: React.FC = () => {
  const { user: currentUser, role: currentRole } = useAuth();
  const { isMobile } = useDevice();
  const { showToast } = useToast();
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
  const [pendingAction, setPendingAction] = useState<UserAction | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmationText, setConfirmationText] = useState("");

  useEffect(() => setConfirmationText(""), [pendingAction]);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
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
  }, [cursor, refreshKey, roleFilter, statusFilter]);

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
    return users.filter((entry) =>
      entry.displayName.toLocaleLowerCase("pt-BR").includes(term)
      || entry.email.toLocaleLowerCase("pt-BR").includes(term)
    );
  }, [search, users]);

  const canManageRole = (entry: AdminUser) => currentRole === "SUPER_ADMIN"
    ? entry.role !== "SUPER_ADMIN" && entry.uid !== currentUser?.uid
    : !["ADMIN", "SUPER_ADMIN"].includes(entry.role) && entry.uid !== currentUser?.uid;
  const canManageAccess = (entry: AdminUser) => currentRole === "SUPER_ADMIN"
    ? entry.role !== "SUPER_ADMIN" && entry.uid !== currentUser?.uid
    : !["ADMIN", "SUPER_ADMIN"].includes(entry.role) && entry.uid !== currentUser?.uid;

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

  const executeAction = async () => {
    if (!pendingAction) return;
    setSaving(true);
    try {
      if (pendingAction.type === "ROLE") {
        await updateUserRole(pendingAction.user.uid, pendingAction.role);
        showToast("Papel do usuário atualizado.", "success");
      } else if (pendingAction.type === "BLOCK") {
        await setUserBlocked(pendingAction.user.uid, pendingAction.blocked);
        showToast(pendingAction.blocked ? "Acesso do usuário bloqueado." : "Acesso do usuário liberado.", "success");
      } else {
        await removeUserAccess(pendingAction.user.uid);
        showToast("Acesso do usuário removido. A auditoria foi preservada.", "success");
      }
      setPendingAction(null);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Não foi possível concluir a ação.", "error");
    } finally {
      setSaving(false);
    }
  };

  const copy = pendingAction ? actionCopy(pendingAction) : null;

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex flex-col gap-1">
          <h1 className="flex items-center gap-2 text-lg font-bold text-gray-100">
            <Shield className="h-5 w-5 text-primary-400" />
            Usuários e permissões
          </h1>
          <p className="text-xs text-gray-400">Gerencie os papéis de acesso. As alterações são registradas na auditoria.</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Input
            aria-label="Buscar usuário por nome ou e-mail"
            placeholder="Buscar por nome ou e-mail..."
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
            {ROLE_OPTIONS.map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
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
          <div className="space-y-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : loadError ? (
          <div className="rounded-xl border border-red-500/30 p-6 text-center">
            <p className="text-sm text-red-300">{loadError}</p>
            <Button className="mt-4" variant="outline" onClick={() => setRefreshKey((key) => key + 1)}>
              <RefreshCw className="mr-2 h-4 w-4" /> Tentar novamente
            </Button>
          </div>
        ) : filteredUsers.length === 0 ? (
          <p className="rounded-xl border border-dashed border-dark-700 p-8 text-center text-sm text-gray-500">
            Nenhum usuário encontrado nesta página.
          </p>
        ) : isMobile ? (
          <div className="space-y-3">
            {filteredUsers.map((entry) => (
              <UserCard
                key={entry.uid}
                entry={entry}
                canManageRole={canManageRole(entry)}
                canManageAccess={canManageAccess(entry)}
                isSuperAdmin={currentRole === "SUPER_ADMIN"}
                onRole={(role) => setPendingAction({ type: "ROLE", user: entry, role })}
                onBlock={(blocked) => setPendingAction({ type: "BLOCK", user: entry, blocked })}
                onRemove={() => setPendingAction({ type: "REMOVE", user: entry })}
              />
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-dark-700">
            <table className="w-full text-left text-xs">
              <thead className="bg-dark-900/70 text-gray-400">
                <tr>
                  <th className="p-3">Usuário</th>
                  <th className="p-3">Papel</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Último acesso</th>
                  <th className="p-3">Alterado por</th>
                  <th className="p-3">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dark-700/70">
                {filteredUsers.map((entry) => (
                  <tr key={entry.uid} className="text-gray-300">
                    <td className="p-3">
                      <UserIdentity entry={entry} />
                    </td>
                    <td className="p-3">
                      {canManageRole(entry) && !entry.removed ? (
                        <select
                          aria-label={`Papel de ${entry.displayName}`}
                          className="min-h-11 rounded-lg border border-dark-600 bg-dark-900 px-2 text-xs text-gray-100"
                          value={entry.role}
                          onChange={(event) => setPendingAction({
                            type: "ROLE",
                            user: entry,
                            role: event.target.value as AppRole
                          })}
                        >
                          {ROLE_OPTIONS.filter((role) => currentRole === "SUPER_ADMIN"
                            || !["ADMIN", "SUPER_ADMIN"].includes(role))
                            .map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
                        </select>
                      ) : <RoleBadge role={entry.role} />}
                    </td>
                    <td className="p-3"><StatusBadge entry={entry} /></td>
                    <td className="p-3">{lastAccess(entry.lastAccess)}</td>
                    <td className="p-3">{entry.roleChangedByName || entry.blockedChangedByName || "—"}</td>
                    <td className="p-3">
                      <UserActions
                        entry={entry}
                        canManageAccess={canManageAccess(entry)}
                        isSuperAdmin={currentRole === "SUPER_ADMIN"}
                        onBlock={(blocked) => setPendingAction({ type: "BLOCK", user: entry, blocked })}
                        onRemove={() => setPendingAction({ type: "REMOVE", user: entry })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-dark-700 pt-3 text-xs text-gray-400">
          <Button variant="outline" size="sm" disabled={pageCursors.length === 0 || loading} onClick={() => changePage("previous")}>
            Página anterior
          </Button>
          <span>Página {pageCursors.length + 1}</span>
          <Button variant="outline" size="sm" disabled={!hasMore || loading} onClick={() => changePage("next")}>
            Próxima página
          </Button>
        </div>
      </Card>

      <Modal
        isOpen={!!pendingAction}
        onClose={() => setPendingAction(null)}
        title={copy?.title || "Confirmar ação"}
        onConfirm={executeAction}
        confirmText={copy?.button}
        confirmVariant={copy?.danger ? "danger" : "primary"}
        confirmDisabled={pendingAction?.type === "REMOVE" && confirmationText !== "REMOVER"}
        isLoading={saving}
      >
        <div className="space-y-4">
          <p className="leading-relaxed">{copy?.description}</p>
          {pendingAction?.type === "REMOVE" && (
            <Input
              label="Digite REMOVER para confirmar"
              autoComplete="off"
              value={confirmationText}
              onChange={(event) => setConfirmationText(event.target.value)}
            />
          )}
        </div>
      </Modal>
    </div>
  );
};

function UserIdentity({ entry }: { entry: AdminUser }) {
  return (
    <div className="flex min-w-48 items-center gap-2.5">
      {entry.photoURL
        ? <img src={entry.photoURL} alt="" className="h-9 w-9 rounded-full object-cover" loading="lazy" />
        : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-dark-700 font-bold text-primary-300">{initials(entry.displayName)}</span>}
      <span className="min-w-0">
        <strong className="block truncate text-gray-100">{entry.displayName}</strong>
        <span className="block truncate text-[10px] text-gray-500">{entry.email}</span>
      </span>
    </div>
  );
}

function RoleBadge({ role }: { role: AppRole }) {
  return <span className="inline-flex rounded-full border border-primary-500/20 bg-primary-500/10 px-2.5 py-1 text-[10px] font-bold text-primary-300">{ROLE_LABELS[role]}</span>;
}

function StatusBadge({ entry }: { entry: AdminUser }) {
  if (entry.removed) return <span className="rounded-full bg-gray-700 px-2.5 py-1 text-[10px] text-gray-300">Removido</span>;
  return <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${entry.active ? "bg-green-500/10 text-green-300" : "bg-red-500/10 text-red-300"}`}>
    {entry.active ? "Ativo" : "Bloqueado"}
  </span>;
}

function UserActions({
  entry,
  canManageAccess,
  isSuperAdmin,
  onBlock,
  onRemove
}: {
  entry: AdminUser;
  canManageAccess: boolean;
  isSuperAdmin: boolean;
  onBlock: (blocked: boolean) => void;
  onRemove: () => void;
}) {
  if (!canManageAccess || entry.removed) return <span className="text-gray-600">—</span>;
  return (
    <div className="flex flex-wrap gap-1.5">
      <Button
        variant={entry.active ? "outline" : "secondary"}
        size="xs"
        className="min-h-11"
        onClick={() => onBlock(entry.active)}
      >
        <UserX className="mr-1 h-3.5 w-3.5" />
        {entry.active ? "Bloquear" : "Liberar"}
      </Button>
      {isSuperAdmin && (
        <Button variant="danger" size="xs" className="min-h-11" onClick={onRemove}>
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
  onRemove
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
    <div className="space-y-3 rounded-xl border border-dark-700 bg-dark-900/40 p-3">
      <div className="flex items-start justify-between gap-2">
        <UserIdentity entry={entry} />
        <StatusBadge entry={entry} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <RoleBadge role={entry.role} />
        <span className="text-[10px] text-gray-500">Acesso: {lastAccess(entry.lastAccess)}</span>
      </div>
      {entry.roleChangedByName && <p className="text-[10px] text-gray-500">Papel alterado por {entry.roleChangedByName}</p>}
      {canManageRole && !entry.removed && (
        <Select
          aria-label={`Papel de ${entry.displayName}`}
          value={entry.role}
          onChange={(event) => onRole(event.target.value as AppRole)}
        >
          {ROLE_OPTIONS.filter((role) => isSuperAdmin || !["ADMIN", "SUPER_ADMIN"].includes(role))
            .map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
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
