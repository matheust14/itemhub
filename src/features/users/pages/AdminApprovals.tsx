import {
  collection,
  type DocumentData,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  type QueryDocumentSnapshot,
  startAfter,
  Timestamp,
  where,
} from "firebase/firestore";
import { Check, Mail, Search, ShieldCheck, X } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";

import { db } from "@/core/firebase";
import { APP_ROLES, type AppRole, can } from "@/core/security";
import { DeviceSwitch } from "@/device/DeviceContext.js";
import { useAuth } from "@/hooks/useAuth.js";
import { backendRequest, jsonBody } from "@/services/backend.js";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  useConfirm,
  useToast,
} from "@/shared/components";

type RequestState = "PENDING" | "APPROVED" | "REJECTED" | "ALL";

interface AccessRequest {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  photoURL?: string;
  provider: string;
  status: Exclude<RequestState, "ALL">;
  requestedAt?: Timestamp;
  requestCount: number;
  decidedAt?: Timestamp;
  decidedByName?: string;
  decisionNote?: string;
}

const PAGE_SIZE = 20;

function requestFromDoc(id: string, data: DocumentData): AccessRequest {
  return {
    id,
    userId: String(data.userId || id),
    displayName: String(data.displayName || "Usuário"),
    email: String(data.email || ""),
    photoURL: typeof data.photoURL === "string" ? data.photoURL : undefined,
    provider: String(data.provider || "password"),
    status: data.status === "APPROVED" || data.status === "REJECTED" ? data.status : "PENDING",
    requestedAt: data.requestedAt instanceof Timestamp ? data.requestedAt : undefined,
    requestCount: Number(data.requestCount || 1),
    decidedAt: data.decidedAt instanceof Timestamp ? data.decidedAt : undefined,
    decidedByName: typeof data.decidedByName === "string" ? data.decidedByName : undefined,
    decisionNote: typeof data.decisionNote === "string" ? data.decisionNote : undefined,
  };
}

function fullDate(value?: Timestamp): string {
  return value ? value.toDate().toLocaleString("pt-BR") : "data indisponível";
}

function relativeDate(value?: Timestamp): string {
  if (!value) return "data indisponível";
  const minutes = Math.max(0, Math.floor((Date.now() - value.toMillis()) / 60_000));
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  return `há ${days} dia${days === 1 ? "" : "s"}`;
}

async function callDecision(
  path: string,
  body: Record<string, unknown>
): Promise<{ alreadyDecided?: boolean; decidedByName?: string }> {
  return backendRequest<{ alreadyDecided?: boolean; decidedByName?: string }>(path, {
    method: "POST",
    body: jsonBody(body),
  });
}

export const AdminApprovals: React.FC = () => {
  const { role, user } = useAuth();
  const { confirm, dialog } = useConfirm();
  const { showToast } = useToast();
  const [filter, setFilter] = useState<RequestState>("PENDING");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState<AccessRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [hasMore, setHasMore] = useState(false);
  const [cursor, setCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [roles, setRoles] = useState<Record<string, AppRole>>({});
  const [rejectionNote, setRejectionNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError("");
    setRows([]);
    setSelected([]);
    setCursor(null);
    const constraints =
      filter === "ALL"
        ? [orderBy("requestedAt", "desc"), limit(PAGE_SIZE)]
        : [where("status", "==", filter), orderBy("requestedAt", "desc"), limit(PAGE_SIZE)];
    const firstPageQuery = query(collection(db, "accessRequests"), ...constraints);
    const unsubscribe = onSnapshot(
      firstPageQuery,
      (snapshot) => {
        const currentCursor = snapshot.docs[snapshot.docs.length - 1] || null;
        setRows(snapshot.docs.map((entry) => requestFromDoc(entry.id, entry.data())));
        setCursor(currentCursor);
        setHasMore(snapshot.size === PAGE_SIZE);
        setLoading(false);
      },
      (reason) => {
        console.error("Não foi possível carregar as solicitações de acesso:", reason);
        setError("Não foi possível carregar as solicitações. Verifique a conexão e tente novamente.");
        setLoading(false);
      }
    );
    return unsubscribe;
  }, [filter, user, reloadVersion]);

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

  const loadMore = async () => {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    setError("");
    try {
      const constraints =
        filter === "ALL"
          ? [orderBy("requestedAt", "desc"), startAfter(cursor), limit(PAGE_SIZE)]
          : [
              where("status", "==", filter),
              orderBy("requestedAt", "desc"),
              startAfter(cursor),
              limit(PAGE_SIZE),
            ];
      const page = await getDocs(query(collection(db, "accessRequests"), ...constraints));
      setRows((current) => {
        const existing = new Set(current.map((entry) => entry.id));
        return [
          ...current,
          ...page.docs
            .filter((entry) => !existing.has(entry.id))
            .map((entry) => requestFromDoc(entry.id, entry.data())),
        ];
      });
      setCursor(page.docs[page.docs.length - 1] || cursor);
      setHasMore(page.size === PAGE_SIZE);
    } catch (reason) {
      console.error("Não foi possível carregar mais solicitações:", reason);
      setError("Não foi possível carregar mais solicitações.");
    } finally {
      setLoadingMore(false);
    }
  };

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
          const result = await callDecision("/api/approve-access", {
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
            await callDecision("/api/reject-access", { userId: entry.userId, note: rejectionNote });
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
            await callDecision("/api/approve-access", { userId: entry.userId, role: "USER" });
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

  const renderActions = (entry: AccessRequest) =>
    entry.status === "PENDING" ? (
      <div className="flex flex-wrap items-center gap-2">
        <Select
          aria-label={`Papel inicial para ${entry.displayName}`}
          className="w-auto min-w-[130px]"
          value={roles[entry.id] || "USER"}
          onChange={(event) =>
            setRoles((current) => ({ ...current, [entry.id]: event.target.value as AppRole }))
          }
          options={roleOptions}
        />
        <Button size="sm" variant="success" disabled={busy} onClick={() => void approve(entry)}>
          <Check className="h-3.5 w-3.5" /> Aprovar
        </Button>
        <Button size="sm" variant="danger" disabled={busy} onClick={() => void reject([entry])}>
          <X className="h-3.5 w-3.5" /> Rejeitar
        </Button>
      </div>
    ) : (
      <p className="text-xs text-ink-secondary">
        {entry.status === "APPROVED" ? "Aprovado" : "Rejeitado"} por {entry.decidedByName || "administrador"}{" "}
        em {fullDate(entry.decidedAt)}
        {entry.decisionNote ? ` · ${entry.decisionNote}` : ""}
      </p>
    );

  const renderRequest = (entry: AccessRequest) => (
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
            <span>Google</span>
          ) : (
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3 w-3" /> E-mail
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

  const requests = (
    <div className="space-y-3">
      {visibleRows.map((entry) => (
        <Card key={entry.id} className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              {entry.status === "PENDING" && (
                <input
                  type="checkbox"
                  aria-label={`Selecionar ${entry.displayName}`}
                  checked={selected.includes(entry.id)}
                  onChange={() => toggleSelected(entry.id)}
                  className="mt-3 h-4 w-4 accent-primary rounded"
                />
              )}
              {renderRequest(entry)}
            </div>
            <div className="pl-7 lg:pl-0">{renderActions(entry)}</div>
          </div>
        </Card>
      ))}
    </div>
  );

  const desktopTable = (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface shadow-ih-sm">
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
          {visibleRows.map((entry) => (
            <tr key={entry.id} className="hover:bg-surface-muted/40 motion-fast">
              <td className="px-4 py-3.5">
                <div className="flex items-center gap-3">
                  {entry.status === "PENDING" && (
                    <input
                      type="checkbox"
                      aria-label={`Selecionar ${entry.displayName}`}
                      checked={selected.includes(entry.id)}
                      onChange={() => toggleSelected(entry.id)}
                      className="h-4 w-4 accent-primary rounded"
                    />
                  )}
                  {renderRequest(entry)}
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

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-1 flex items-center gap-1.5 text-primary-text">
            <ShieldCheck className="h-4 w-4" />
            <span className="text-[11px] font-semibold uppercase tracking-wider">Administração</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-ink">Aprovação de acessos</h1>
          <p className="mt-1 text-xs text-ink-secondary">
            Revise pedidos antes de liberar o acesso ao sistema.
          </p>
        </div>
        {filter === "PENDING" && selected.length > 0 && (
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
        )}
      </header>

      <Card className="space-y-4 p-4 sm:p-5">
        <Tabs<RequestState>
          value={filter}
          onChange={setFilter}
          items={[
            { id: "PENDING", label: "Pendentes" },
            { id: "APPROVED", label: "Aprovados" },
            { id: "REJECTED", label: "Rejeitados" },
            { id: "ALL", label: "Todos" },
          ]}
        />
        <Input
          aria-label="Buscar por nome ou e-mail"
          placeholder="Buscar por nome ou e-mail..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          icon={<Search className="h-4 w-4" />}
        />
      </Card>

      {error && (
        <Card className="border-danger/30 bg-danger/5 p-5 text-sm text-danger">
          <p role="alert">{error}</p>
          <Button
            size="sm"
            className="mt-3"
            variant="secondary"
            onClick={() => setReloadVersion((current) => current + 1)}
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
          icon={<ShieldCheck className="h-5 w-5" />}
          title={filter === "PENDING" ? "Nenhuma solicitação pendente" : "Nenhuma solicitação encontrada"}
          description="Novos pedidos de acesso aparecerão automaticamente nesta lista."
        />
      ) : (
        <DeviceSwitch mobile={requests} desktop={desktopTable} />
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
