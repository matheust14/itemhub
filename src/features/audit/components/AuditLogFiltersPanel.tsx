import React from "react";

import { Input, Select } from "@/shared/components";

export type AuditPeriodFilter = "ALL" | "TODAY" | "7" | "30" | "CUSTOM";

interface AuditLogFiltersPanelProps {
  periodFilter: AuditPeriodFilter;
  userFilter: string;
  actionFilter: string;
  entityFilter: string;
  customStart: string;
  customEnd: string;
  userOptions: Array<[string, string]>;
  onPeriodChange: (value: AuditPeriodFilter) => void;
  onUserChange: (value: string) => void;
  onActionChange: (value: string) => void;
  onEntityChange: (value: string) => void;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
}

export const AuditLogFiltersPanel: React.FC<AuditLogFiltersPanelProps> = ({
  periodFilter,
  userFilter,
  actionFilter,
  entityFilter,
  customStart,
  customEnd,
  userOptions,
  onPeriodChange,
  onUserChange,
  onActionChange,
  onEntityChange,
  onCustomStartChange,
  onCustomEndChange,
}) => (
  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
    <Select
      aria-label="Filtrar por período"
      value={periodFilter}
      onChange={(event) => onPeriodChange(event.target.value as AuditPeriodFilter)}
    >
      <option value="ALL">Todo período</option>
      <option value="TODAY">Hoje</option>
      <option value="7">Últimos 7 dias</option>
      <option value="30">Últimos 30 dias</option>
      <option value="CUSTOM">Período personalizado</option>
    </Select>
    <Select
      aria-label="Filtrar por usuário"
      value={userFilter}
      onChange={(event) => onUserChange(event.target.value)}
    >
      <option value="">Todos os usuários</option>
      {userOptions.map(([uid, name]) => (
        <option key={uid} value={uid}>
          {name}
        </option>
      ))}
    </Select>
    <Select
      aria-label="Filtrar por ação"
      value={actionFilter}
      onChange={(event) => onActionChange(event.target.value)}
    >
      <option value="">Todas as ações</option>
      {[
        "CREATE",
        "UPDATE",
        "DELETE",
        "STOCK_MOVEMENT",
        "ROLE_CHANGE",
        "BLOCK",
        "UNBLOCK",
        "USER_REMOVAL",
        "LOGIN",
        "LOGIN_REQUEST",
        "ACCESS_APPROVED",
        "ACCESS_REJECTED",
        "EXPORT",
        "RESET",
      ].map((action) => (
        <option key={action} value={action}>
          {action.replace(/_/g, " ")}
        </option>
      ))}
    </Select>
    <Select
      aria-label="Filtrar por entidade"
      value={entityFilter}
      onChange={(event) => onEntityChange(event.target.value)}
    >
      <option value="">Todas as entidades</option>
      {["Item", "Categoria", "Estante", "User", "AccessRequest", "Sistema", "AuditLog"].map((entity) => (
        <option key={entity} value={entity}>
          {entity}
        </option>
      ))}
    </Select>
    {periodFilter === "CUSTOM" && (
      <div className="grid grid-cols-2 gap-2.5 sm:col-span-2 lg:col-span-4">
        <Input
          type="date"
          aria-label="Data inicial"
          value={customStart}
          onChange={(event) => onCustomStartChange(event.target.value)}
        />
        <Input
          type="date"
          aria-label="Data final"
          value={customEnd}
          onChange={(event) => onCustomEndChange(event.target.value)}
        />
      </div>
    )}
  </div>
);
