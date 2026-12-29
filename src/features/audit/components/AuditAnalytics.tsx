import React, { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useTheme } from "@/contexts/ThemeContext.js";
import { SectionPanel, Skeleton } from "@/shared/components";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { AuditLog } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

interface AuditAnalyticsProps {
  logs: AuditLog[];
  loading: boolean;
  selectedAction: string;
  onToggleAction: (action: string) => void;
}

export const AuditAnalytics: React.FC<AuditAnalyticsProps> = ({
  logs,
  loading,
  selectedAction,
  onToggleAction,
}) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];

  const timelineData = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; eventos: number }>();
    const ordered = [...logs].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    const dates = ordered.map((log) => new Date(log.createdAt)).filter((d) => !Number.isNaN(d.getTime()));
    const spanDays =
      dates.length > 1 ? (dates[dates.length - 1].getTime() - dates[0].getTime()) / 86_400_000 : 0;
    // Períodos longos incluem o ano para evitar rótulos de data repetidos (ex.: "07/12" em anos distintos).
    const withYear = spanDays > 120;
    for (const log of ordered) {
      const d = new Date(log.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = d.toISOString().slice(0, 10);
      const current = groups.get(key) || {
        key,
        label: d.toLocaleDateString("pt-BR", {
          day: "2-digit",
          month: "2-digit",
          ...(withYear ? { year: "2-digit" } : {}),
        }),
        eventos: 0,
      };
      current.eventos += 1;
      groups.set(key, current);
    }
    return Array.from(groups.values());
  }, [logs]);

  const actionData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const log of logs) {
      if (!log.action) continue;
      counts.set(log.action, (counts.get(log.action) || 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([action, count]) => ({
        action,
        label: action.replace(/_/g, " "),
        count,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [logs]);

  const tooltipStyle: React.CSSProperties = {
    backgroundColor: chartTheme.tooltipBg,
    border: `1px solid ${chartTheme.tooltipBorder}`,
    borderRadius: "10px",
    fontSize: "12px",
    color: chartTheme.tooltipText,
    boxShadow: "var(--ih-shadow-md)",
  };

  const ACCENT = SECTION_TONES.audit.accent;

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
      <SectionPanel accent={ACCENT} title="Atividade por dia" className="min-w-0">
        <p className="mb-3 text-xs text-ink-muted">Quantidade de eventos registrados por dia</p>
        {loading ? (
          <Skeleton className="h-48 w-full rounded-xl" />
        ) : timelineData.length === 0 ? (
          <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o período.</p>
        ) : (
        <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={timelineData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: chartTheme.axisTick, fontSize: 10 }}
              interval="equidistantPreserveStart"
              minTickGap={28}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
            />
            <Tooltip
              contentStyle={tooltipStyle}
              labelFormatter={(label) => `Data: ${label}`}
              formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Eventos"]}
            />
            <Area
              type="linear"
              dataKey="eventos"
              stroke={chartTheme.palette[0]}
              strokeWidth={2}
              fill={chartTheme.palette[0]}
              fillOpacity={0.12}
              dot={{ r: 3, fill: chartTheme.palette[0], strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              isAnimationActive
            />
          </AreaChart>
        </ResponsiveContainer>
        </div>
        )}
      </SectionPanel>

      <SectionPanel accent={ACCENT} title="Eventos por ação" className="min-w-0">
        <p className="mb-3 text-xs text-ink-muted">Clique em uma barra para filtrar por ação</p>
        {loading ? (
          <Skeleton className="h-48 w-full rounded-xl" />
        ) : actionData.length === 0 ? (
          <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o período.</p>
        ) : (
        <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={actionData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: chartTheme.axisTick, fontSize: 10 }}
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
              formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Registros"]}
            />
            <Bar
              dataKey="count"
              radius={[6, 6, 0, 0]}
              maxBarSize={36}
              className="cursor-pointer"
              onClick={(_, index) => {
                const row = actionData[index];
                if (!row) return;
                onToggleAction(selectedAction === row.action ? "" : row.action);
              }}
            >
              {actionData.map((entry, index) => (
                <Cell
                  key={entry.action}
                  fill={chartTheme.palette[index % chartTheme.palette.length]}
                  opacity={selectedAction && selectedAction !== entry.action ? 0.35 : 1}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        </div>
        )}
      </SectionPanel>
    </div>
  );
};
