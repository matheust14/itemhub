import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useTheme } from "@/contexts/ThemeContext.js";
import { KpiTile, SectionPanel, Skeleton } from "@/shared/components";
import {
  RefClockIcon,
  RefCircleXIcon,
  RefUserCheckIcon,
  RefUsersIcon,
} from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import { designTokens } from "@/theme/tokens.js";

import type { AccessRequest } from "../services/accessRequests.js";

interface AccessRequestsAnalyticsProps {
  entries: AccessRequest[];
  loading: boolean;
}

const ACCENT = SECTION_TONES.approvals.accent;

export const AccessRequestsAnalytics: React.FC<AccessRequestsAnalyticsProps> = ({ entries, loading }) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];

  const kpis = useMemo(() => {
    const total = entries.length;
    const pending = entries.filter((e) => e.status === "PENDING").length;
    const approved = entries.filter((e) => e.status === "APPROVED").length;
    const rejected = entries.filter((e) => e.status === "REJECTED").length;
    return { total, pending, approved, rejected };
  }, [entries]);

  const providerData = useMemo(() => {
    let google = 0;
    let password = 0;
    for (const entry of entries) {
      if (entry.provider === "google") google += 1;
      else password += 1;
    }
    return [
      { name: "Google", value: google, color: chartTheme.palette[0] },
      { name: "E-mail e senha", value: password, color: chartTheme.palette[1] },
    ].filter((d) => d.value > 0);
  }, [entries, chartTheme]);

  const dailyData = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; pedidos: number }>();
    for (const entry of entries) {
      if (!entry.requestedAt) continue;
      const d = entry.requestedAt.toDate();
      const key = d.toISOString().slice(0, 10);
      const current = groups.get(key) || {
        key,
        label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
        pedidos: 0,
      };
      current.pedidos += 1;
      groups.set(key, current);
    }
    return Array.from(groups.values()).sort((a, b) => a.key.localeCompare(b.key));
  }, [entries]);

  const tooltipStyle: React.CSSProperties = {
    backgroundColor: chartTheme.tooltipBg,
    border: `1px solid ${chartTheme.tooltipBorder}`,
    borderRadius: "10px",
    fontSize: "12px",
    color: chartTheme.tooltipText,
    boxShadow: "var(--ih-shadow-md)",
  };

  return (
    <div className="ih-page">
      <div className="ih-kpi-grid">
        <KpiTile
          label="No recorte"
          value={kpis.total}
          icon={<RefUsersIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
        />
        <KpiTile
          label="Pendentes"
          value={kpis.pending}
          icon={<RefClockIcon size={20} strokeWidth={1.7} />}
          accent={SECTION_TONES.warning.accent}
        />
        <KpiTile
          label="Aprovados"
          value={kpis.approved}
          icon={<RefUserCheckIcon size={20} strokeWidth={1.7} />}
          accent={SECTION_TONES.success.accent}
        />
        <KpiTile
          label="Rejeitados"
          value={kpis.rejected}
          icon={<RefCircleXIcon size={20} strokeWidth={1.7} />}
          accent={SECTION_TONES.danger.accent}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <SectionPanel accent={ACCENT} title="Solicitações por dia" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Pedidos recebidos no filtro atual</p>
          {loading ? (
            <Skeleton className="h-44 w-full rounded-xl" />
          ) : dailyData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o período.</p>
          ) : (
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: chartTheme.cursorFill }}
                    formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Solicitações"]}
                  />
                  <Bar dataKey="pedidos" radius={[6, 6, 0, 0]} maxBarSize={36} fill={ACCENT} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionPanel>

        <SectionPanel accent={ACCENT} title="Método de autenticação" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Origem das solicitações listadas</p>
          {loading ? (
            <Skeleton className="h-44 w-full rounded-xl" />
          ) : providerData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o período.</p>
          ) : (
            <div className="flex h-44 flex-col justify-between">
              <div className="h-28">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={providerData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={28}
                      outerRadius={46}
                      paddingAngle={2}
                    >
                      {providerData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Solicitações"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 border-t border-line pt-2">
                {providerData.map((entry) => (
                  <span
                    key={entry.name}
                    className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: entry.color }}
                      aria-hidden="true"
                    />
                    <span>{entry.name}</span>
                    <strong className="tabular-nums text-ink">{entry.value.toLocaleString("pt-BR")}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}
        </SectionPanel>
      </div>
    </div>
  );
};
