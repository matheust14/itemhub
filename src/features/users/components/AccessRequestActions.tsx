import { Check, X } from "lucide-react";
import React from "react";

import type { AppRole } from "@/core/security";
import { Button, Select } from "@/shared/components";

import { type AccessRequest, fullDate } from "../services/accessRequests.js";

interface AccessRequestActionsProps {
  entry: AccessRequest;
  role: AppRole;
  roleOptions: Array<{ value: AppRole; label: string }>;
  busy: boolean;
  onRoleChange: (role: AppRole) => void;
  onApprove: () => void;
  onReject: () => void;
}

export const AccessRequestActions: React.FC<AccessRequestActionsProps> = ({
  entry,
  role,
  roleOptions,
  busy,
  onRoleChange,
  onApprove,
  onReject,
}) =>
  entry.status === "PENDING" ? (
    <div className="flex flex-wrap items-center gap-2">
      <Select
        aria-label={`Papel inicial para ${entry.displayName}`}
        className="w-auto min-w-[130px]"
        value={role}
        onChange={(event) => onRoleChange(event.target.value as AppRole)}
        options={roleOptions}
      />
      <Button size="sm" variant="success" disabled={busy} onClick={onApprove}>
        <Check className="h-3.5 w-3.5" /> Aprovar
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={busy}
        onClick={onReject}
        className="text-danger border-danger/30 hover:bg-danger/10 hover:text-danger"
      >
        <X className="h-3.5 w-3.5" /> Rejeitar
      </Button>
    </div>
  ) : (
    <p className="text-xs text-ink-secondary">
      {entry.status === "APPROVED" ? "Aprovado" : "Rejeitado"} por {entry.decidedByName || "administrador"} em{" "}
      {fullDate(entry.decidedAt)}
      {entry.decisionNote ? ` · ${entry.decisionNote}` : ""}
    </p>
  );
