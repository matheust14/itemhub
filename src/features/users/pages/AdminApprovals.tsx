import { Search, ShieldCheck } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import { APP_ROLES, type AppRole, can } from "@/core/security";
import { useAuth } from "@/hooks/useAuth.js";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  SegmentedControl,
  Skeleton,
  Textarea,
  useConfirm,
  useToast,
} from "@/shared/components";
import { RefUserCheckIcon } from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";

import { AccessRequestActions } from "../components/AccessRequestActions.js";
import { AccessRequestResults } from "../components/AccessRequestResults.js";
import { AccessRequestsAnalytics } from "../components/AccessRequestsAnalytics.js";
import { useAccessRequests } from "../hooks/useAccessRequests.js";
import { callAccessDecision } from "../services/accessDecisions.js";
import { type AccessRequest, type RequestState } from "../services/accessRequests.js";

export const AdminApprovals: React.FC = () => {
  const { role, user } = useAuth();
  const { confirm, dialog } = useConfirm();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<RequestState>("PENDING");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [roles, setRoles] = useState<Record<string, AppRole>>({});
  const [rejectionNote, setRejectionNote] = useState("");
  const [busy, setBusy] = useState(false);
  const { rows, loading, loadingMore, error, hasMore, loadMore, retry } = useAccessRequests(filter, user);

  useEffect(() => setSelected([]), [filter, user]);

  const visibleRows = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("pt-BR");
    if (!term) return rows;
    return rows.filter(
      (entry) =>
        entry.displayName.toLocaleLowerCase("pt-BR").includes(term) ||
        entry.email.toLocaleLowerCase("pt-BR").includes(term)
    );
  }, [rows, search]);

  const allowedRoles = APP_ROLES.filter(
    (value) => can(role, "manageAdmins") || !can(value, "managePermissions")
  );
  const roleOptions = allowedRoles.map((value) => ({ value, label: value.replace("_", " ") }));

  const approve = async (entry: AccessRequest, assignedRole = roles[entry.id] || "USER") => {
    const highRole = assignedRole === "ADMIN" || assignedRole === "SUPER_ADMIN";
    const accepted = await confirm({
      title: "Aprovar solicitação",
      description: (
        <p>
          Aprovar <strong className="text-ink">{entry.displayName}</strong> ({entry.email}) e conceder o papel{" "}
          <strong className="text-primary-text">{assignedRole}</strong>? A pessoa poderá acessar os recursos
          permitidos por esse papel.
        </p>
      ),
      confirmText: "Aprovar acesso",
      variant: "success",
      requiredText: highRole ? "APROVAR" : undefined,
      onConfirm: async () => {
        setBusy(true);
        try {
          const result = await callAccessDecision("/api/approve-access", {
            userId: entry.userId,
            role: assignedRole,
          });
          showToast(
            result.alreadyDecided
              ? `Já decidido por ${result.decidedByName || "outro administrador"}.`
              : "Acesso aprovado.",
            result.alreadyDecided ? "info" : "success"
          );
        } finally {
          setBusy(false);
        }
      },
    });
    if (accepted) setSelected((current) => current.filter((id) => id !== entry.id));
  };

  const reject = async (entries: AccessRequest[], bulk = false) => {
    setRejectionNote("");
    const accepted = await confirm({
      title: bulk ? "Rejeitar solicitações selecionadas" : "Rejeitar solicitação",
      description: (
        <div className="space-y-3">
          <p>
            Rejeitar{" "}
            {bulk ? (
              `${entries.length} solicitações selecionadas`
            ) : (
              <>
                <strong className="text-ink">{entries[0]?.displayName}</strong> ({entries[0]?.email})
              </>
            )}
            ? A pessoa ficará sem acesso ao ItemHub.
          </p>
          <Textarea
            label="Motivo (opcional)"
            value={rejectionNote}
            onChange={(event) => setRejectionNote(event.target.value)}
            maxLength={500}
          />
        </div>
      ),
      confirmText: bulk ? "Rejeitar selecionadas" : "Rejeitar acesso",
      variant: "danger",
      requiredText: bulk ? "REJEITAR" : undefined,
      onConfirm: async () => {
        setBusy(true);
        let completed = 0;
        try {
          for (const entry of entries) {
            await callAccessDecision("/api/reject-access", { userId: entry.userId, note: rejectionNote });
            completed++;
          }
          showToast(bulk ? `${completed} solicitações rejeitadas.` : "Solicitação rejeitada.", "success");
        } catch (reason) {
          if (completed > 0) {
            throw new Error(
              `${completed} de ${entries.length} solicitações foram decididas. ${reason instanceof Error ? reason.message : ""}`
            );
          }
          throw reason;
        } finally {
          setBusy(false);
        }
      },
    });
    if (accepted) setSelected([]);
  };

  const bulkApprove = async () => {
    const entries = rows.filter((entry) => selected.includes(entry.id) && entry.status === "PENDING");
    if (!entries.length) return;
    const accepted = await confirm({
      title: "Aprovar solicitações selecionadas",
      description: (
        <>
          Aprovar {entries.length} pessoas com o papel inicial{" "}
          <strong className="text-primary-text">USER</strong>?
        </>
      ),
      confirmText: "Aprovar selecionadas",
      variant: "success",
      onConfirm: async () => {
        setBusy(true);
        let completed = 0;
        try {
          for (const entry of entries) {
            await callAccessDecision("/api/approve-access", { userId: entry.userId, role: "USER" });
            completed++;
          }
          showToast(`${completed} solicitações aprovadas como USER.`, "success");
        } catch (reason) {
          if (completed > 0) {
            throw new Error(
              `${completed} de ${entries.length} aprovações foram concluídas. ${reason instanceof Error ? reason.message : ""}`
            );
          }
          throw reason;
        } finally {
          setBusy(false);
        }
      },
    });
    if (accepted) setSelected([]);
  };

  const toggleSelected = (id: string) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    );
  };

  const accent = SECTION_TONES.approvals.accent;

  return (
    <div className="ih-page">
      <PageHeader
        icon={RefUserCheckIcon}
        accent={accent}
        title="Aprovações"
        description="Revise pedidos de acesso"
        secondaryActions={
          filter === "PENDING" && selected.length > 0 ? (
            <div className="flex gap-2">
              <Button size="sm" variant="success" disabled={busy} onClick={() => void bulkApprove()}>
                Aprovar ({selected.length})
              </Button>
              <Button
                size="sm"
                variant="danger"
                disabled={busy}
                onClick={() =>
                  void reject(
                    rows.filter((entry) => selected.includes(entry.id) && entry.status === "PENDING"),
                    true
                  )
                }
              >
                Rejeitar ({selected.length})
              </Button>
            </div>
          ) : undefined
        }
      />

      <AccessRequestsAnalytics entries={visibleRows} loading={loading} />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <SegmentedControl<RequestState>
          ariaLabel="Filtrar solicitações por status"
          value={filter}
          onChange={setFilter}
          options={[
            {
              value: "PENDING",
              label: "Pendentes",
              count: filter === "PENDING" ? visibleRows.length : undefined,
            },
            { value: "APPROVED", label: "Aprovados" },
            { value: "REJECTED", label: "Rejeitados" },
            { value: "ALL", label: "Todos" },
          ]}
        />
        <div className="ih-search min-w-0 flex-1 lg:max-w-sm">
          <Search size={17} strokeWidth={1.7} aria-hidden="true" />
          <input
            type="search"
            aria-label="Buscar por nome ou e-mail"
            placeholder="Buscar nome ou e-mail..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>

      {error && (
        <Card className="border-danger/30 bg-danger/5 p-5 text-sm text-danger">
          <p role="alert">{error}</p>
          <Button
            size="sm"
            className="mt-3"
            variant="secondary"
            onClick={() => {
              setSelected([]);
              retry();
            }}
          >
            Tentar novamente
          </Button>
        </Card>
      )}

      {loading ? (
        <div className="space-y-3" aria-label="Carregando solicitações">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      ) : visibleRows.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title={filter === "PENDING" ? "Nenhuma solicitação pendente" : "Nenhuma solicitação encontrada"}
          description="Novos pedidos de acesso aparecerão automaticamente nesta lista."
        />
      ) : (
        <AccessRequestResults
          entries={visibleRows}
          accent={accent}
          selectedIds={selected}
          onToggleSelected={toggleSelected}
          renderActions={(entry) => (
            <AccessRequestActions
              entry={entry}
              role={roles[entry.id] || "USER"}
              roleOptions={roleOptions}
              busy={busy}
              onRoleChange={(role) => setRoles((current) => ({ ...current, [entry.id]: role }))}
              onApprove={() => void approve(entry)}
              onReject={() => void reject([entry])}
            />
          )}
        />
      )}

      {hasMore && (
        <div className="flex justify-center">
          <Button variant="secondary" isLoading={loadingMore} onClick={() => void loadMore()}>
            Carregar mais
          </Button>
        </div>
      )}
      {dialog}
    </div>
  );
};
