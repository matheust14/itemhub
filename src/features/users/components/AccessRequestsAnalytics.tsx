import { CheckCircle2, Clock, UserPlus, XCircle } from "lucide-react";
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
import { ChartCard, KpiCard } from "@/shared/components";
import { designTokens } from "@/theme/tokens.js";

import type { AccessRequest } from "../services/accessRequests.js";

interface AccessRequestsAnalyticsProps {
  entries: AccessRequest[];
  loading: boolean;
}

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
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiCard
          label="No recorte"
          value={kpis.total}
          icon={<UserPlus className="w-4 h-4" />}
          tone="primary"
          loading={loading}
        />
        <KpiCard
          label="Pendentes"
          value={kpis.pending}
          icon={<Clock className="w-4 h-4" />}
          tone={kpis.pending > 0 ? "warning" : "neutral"}
          loading={loading}
        />
        <KpiCard
          label="Aprovados"
          value={kpis.approved}
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="success"
          loading={loading}
        />
        <KpiCard
          label="Rejeitados"
          value={kpis.rejected}
          icon={<XCircle className="w-4 h-4" />}
          tone={kpis.rejected > 0 ? "danger" : "neutral"}
          loading={loading}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Solicitações por dia"
          subtitle="Pedidos recebidos no filtro atual"
          loading={loading}
          empty={dailyData.length === 0}
          heightClass="h-44"
          delayIndex={0}
        >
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
              <Bar dataKey="pedidos" radius={[6, 6, 0, 0]} maxBarSize={36} fill={chartTheme.palette[0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Método de autenticação"
          subtitle="Origem das solicitações listadas"
          loading={loading}
          empty={providerData.length === 0}
          heightClass="h-44"
          delayIndex={1}
        >
          <div className="h-full flex flex-col justify-between">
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
            <div className="flex justify-center gap-4 pt-2 border-t border-line">
              {providerData.map((entry) => (
                <span
                  key={entry.name}
                  className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: entry.color }}
                    aria-hidden="true"
                  />
                  <span>{entry.name}</span>
                  <strong className="tabular-nums text-ink">{entry.value.toLocaleString("pt-BR")}</strong>
                </span>
              ))}
            </div>
          </div>
        </ChartCard>
      </div>
    </div>
  );
};
