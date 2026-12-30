import type { DocumentData, QueryDocumentSnapshot } from "firebase/firestore";
import { Search } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { can } from "@/core/security";
import { useDevice } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { Button, PageHeader, SectionPanel, Select } from "@/shared/components";
import { RefUsersIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

import { AdminUsersAnalytics } from "../components/AdminUsersAnalytics.js";
import { AdminUsersResults } from "../components/AdminUsersResults.js";
import { useAdminUserActions } from "../hooks/useAdminUserActions.js";
import {
  type AdminUser,
  type AppRole,
  getAdminUser,
  subscribeAdminUsers,
  type UserStatusFilter,
} from "../services/adminUsers.js";
import { ROLE_LABELS, ROLE_OPTIONS } from "../utils/adminUserDisplay.js";

const PAGE_SIZE = 20;

export const AdminUsers: React.FC = () => {
  const [searchParams] = useSearchParams();
  const selectedUid = searchParams.get("uid") || "";
  const { user: currentUser, role: currentRole } = useAuth();
  const { isMobile } = useDevice();
  const { executeAction, dialog } = useAdminUserActions();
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
  const assignableRoles = ROLE_OPTIONS.filter((role) => canManageAdmins || !can(role, "managePermissions"));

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

  const accent = SECTION_TONES.users.accent;

  return (
    <div className="ih-page">
      <PageHeader
        icon={RefUsersIcon}
        accent={accent}
        title="Usuários"
        description="Papéis e permissões"
      />

      <AdminUsersAnalytics
        users={filteredUsers}
        loading={loading}
        selectedRole={roleFilter}
        selectedStatus={statusFilter}
        onToggleRole={(nextRole) => {
          setRoleFilter(nextRole);
          setPageCursors([]);
          setCursor(null);
        }}
        onToggleStatus={(nextStatus) => {
          setStatusFilter(nextStatus);
          setPageCursors([]);
          setCursor(null);
        }}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="ih-search min-w-0 flex-1 lg:max-w-sm">
          <Search size={17} strokeWidth={1.7} aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar usuário por nome ou e-mail"
            placeholder="Buscar nome ou e-mail..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Select
          aria-label="Filtrar por papel"
          value={roleFilter}
          onChange={(event) => {
            setRoleFilter(event.target.value as AppRole | "ALL");
            setPageCursors([]);
            setCursor(null);
          }}
          className="w-full lg:w-48"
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
          className="w-full lg:w-40"
        >
          <option value="ALL">Todos os status</option>
          <option value="ACTIVE">Ativos</option>
          <option value="BLOCKED">Bloqueados</option>
        </Select>
      </div>

      <SectionPanel accent={accent} className="space-y-5">
        <AdminUsersResults
          users={filteredUsers}
          currentUid={currentUser?.uid}
          isMobile={isMobile}
          loading={loading}
          loadError={loadError}
          isSuperAdmin={canManageAdmins}
          roleOptions={assignableRoles}
          canManageRole={canManageRole}
          canManageAccess={canManageAccess}
          onRetry={() => setRefreshKey((key) => key + 1)}
          onRoleChange={(entry, role) => void executeAction({ type: "ROLE", user: entry, role })}
          onBlock={(entry, blocked) => void executeAction({ type: "BLOCK", user: entry, blocked })}
          onRemove={(entry) => void executeAction({ type: "REMOVE", user: entry })}
        />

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
      </SectionPanel>

      {dialog}
    </div>
  );
};
