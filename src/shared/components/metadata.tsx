import React from "react";

import { useDevice } from "@/device/DeviceContext.js";

interface AttributionProps {
  createdByName?: string;
  createdAt?: string;
  updatedByName?: string;
  updatedAt?: string;
}

function relativeTime(value?: string): { label: string; fullDate: string } {
  if (!value) return { label: "data não informada", fullDate: "Data não informada" };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { label: "data não informada", fullDate: "Data não informada" };

  const seconds = Math.round((date.getTime() - Date.now()) / 1000);
  const intervals: Array<[number, Intl.RelativeTimeFormatUnit]> = [
    [60, "second"],
    [60, "minute"],
    [24, "hour"],
    [7, "day"],
    [4.345, "week"],
    [12, "month"],
    [Number.POSITIVE_INFINITY, "year"],
  ];
  let valueInUnit = seconds;
  let unit: Intl.RelativeTimeFormatUnit = "second";
  for (const [divisor, currentUnit] of intervals) {
    if (Math.abs(valueInUnit) < divisor) {
      unit = currentUnit;
      break;
    }
    valueInUnit = Math.round(valueInUnit / divisor);
    unit = currentUnit;
  }
  const label = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" }).format(valueInUnit, unit);
  return { label, fullDate: date.toLocaleString("pt-BR") };
}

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

function compactName(name: string): string {
  const firstName = name.split("@")[0].trim().split(/\s+/)[0] || name;
  return firstName.length > 18 ? `${firstName.slice(0, 17)}…` : firstName;
}

const ActorLine: React.FC<{ name: string; timestamp?: string; prefix: string }> = ({
  name,
  timestamp,
  prefix,
}) => {
  const { isCompact } = useDevice();
  const time = relativeTime(timestamp);
  const displayName = isCompact ? compactName(name) : name;

  return (
    <span
      className="flex min-w-0 items-center gap-1.5"
      title={`${name} · ${time.fullDate}`}
      aria-label={`${prefix} ${name} em ${time.fullDate}`}
    >
      <span
        className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-muted border border-line text-[9px] font-semibold text-ink-secondary"
        aria-hidden="true"
      >
        {initials(name)}
      </span>
      <span className="truncate">
        {prefix} <strong className="font-medium text-ink-secondary">{displayName}</strong>{" "}
        <time dateTime={timestamp}>{time.label}</time>
      </span>
    </span>
  );
};

export const UserByline: React.FC<{ userName?: string; createdAt?: string }> = ({ userName, createdAt }) => (
  <ActorLine name={userName || "Usuário desconhecido"} timestamp={createdAt} prefix="Por" />
);

export const Attribution: React.FC<AttributionProps> = ({
  createdByName,
  createdAt,
  updatedByName,
  updatedAt,
}) => {
  const creator = createdByName || "Usuário desconhecido";
  const editor = updatedByName || "Usuário desconhecido";

  return (
    <div className="min-w-0 space-y-1 text-[11px] leading-relaxed text-ink-muted">
      <ActorLine name={creator} timestamp={createdAt} prefix="Criado por" />
      <ActorLine name={editor} timestamp={updatedAt || createdAt} prefix="Atualizado por" />
    </div>
  );
};

// 12. Skeleton Loaders Refinados
export const Skeleton: React.FC<{ className?: string }> = ({ className = "h-4 w-full" }) => {
  return <div className={`ih-skeleton rounded-lg ${className}`} aria-hidden="true" />;
};

export const TableSkeleton: React.FC<{ rows?: number; columns?: number }> = ({ rows = 5, columns = 5 }) => (
  <div className="rounded-2xl border border-line bg-surface overflow-hidden" aria-label="Carregando tabela">
    <div
      className="bg-surface-muted/70 border-b border-line px-4 py-3 grid gap-4"
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {Array.from({ length: columns }, (_, i) => (
        <Skeleton key={i} className="h-3 w-20" />
      ))}
    </div>
    <div className="divide-y divide-line">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <div
          key={rowIndex}
          className="px-4 py-3.5 grid gap-4 items-center"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: columns }, (_, colIndex) => (
            <Skeleton
              key={colIndex}
              className={`h-3.5 ${colIndex === 0 ? "w-24" : colIndex === 1 ? "w-4/5" : "w-16"}`}
            />
          ))}
        </div>
      ))}
    </div>
  </div>
);

export const CardGridSkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" aria-label="Carregando itens">
    {Array.from({ length: count }, (_, index) => (
      <div key={index} className="rounded-2xl border border-line bg-surface p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2 flex-1">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-20" />
          </div>
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <Skeleton className="h-14 w-full rounded-xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
        <div className="pt-3 border-t border-line flex justify-between items-center">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-8 w-24 rounded-lg" />
        </div>
      </div>
    ))}
  </div>
);
