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
  RefCircleXIcon,
  RefShieldIcon,
  RefUserCheckIcon,
  RefUsersIcon,
} from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import { designTokens } from "@/theme/tokens.js";

import type { AdminUser, AppRole, UserStatusFilter } from "../services/adminUsers.js";
import { ROLE_LABELS } from "../utils/adminUserDisplay.js";

interface AdminUsersAnalyticsProps {
  users: AdminUser[];
  loading: boolean;
  selectedRole: AppRole | "ALL";
  selectedStatus: UserStatusFilter;
  onToggleRole: (role: AppRole | "ALL") => void;
  onToggleStatus: (status: UserStatusFilter) => void;
}

const ACCENT = SECTION_TONES.users.accent;
const FILL = SECTION_TONES.users.fill;

export const AdminUsersAnalytics: React.FC<AdminUsersAnalyticsProps> = ({
  users,
  loading,
  selectedRole,
  selectedStatus,
  onToggleRole,
  onToggleStatus,
}) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];

  const kpis = useMemo(() => {
    const total = users.length;
    const active = users.filter((u) => u.active && !u.removed).length;
    const blocked = users.filter((u) => !u.active && !u.removed).length;
    const elevated = users.filter((u) => ["MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(u.role)).length;
    return { total, active, blocked, elevated };
  }, [users]);

  const roleData = useMemo(() => {
    const counts = new Map<AppRole, number>();
    for (const u of users) {
      counts.set(u.role, (counts.get(u.role) || 0) + 1);
    }
    return Array.from(counts.entries()).map(([role, count]) => ({
      role,
      name: ROLE_LABELS[role] || role,
      count,
    }));
  }, [users]);

  const statusData = useMemo(() => {
    const activeCount = users.filter((u) => u.active && !u.removed).length;
    const blockedCount = users.filter((u) => !u.active && !u.removed).length;
    return [
      { key: "ACTIVE" as UserStatusFilter, name: "Ativos", value: activeCount, color: "#10B981" },
      { key: "BLOCKED" as UserStatusFilter, name: "Bloqueados", value: blockedCount, color: "#DC2626" },
    ].filter((entry) => entry.value > 0);
  }, [users]);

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
          label="Usuários"
          value={kpis.total}
          icon={<RefUsersIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={FILL}
        />
        <KpiTile
          label="Ativos"
          value={kpis.active}
          icon={<RefUserCheckIcon size={20} strokeWidth={1.7} />}
          accent={SECTION_TONES.success.accent}
          fill={SECTION_TONES.success.fill}
        />
        <KpiTile
          label="Bloqueados"
          value={kpis.blocked}
          icon={<RefCircleXIcon size={20} strokeWidth={1.7} />}
          accent={SECTION_TONES.danger.accent}
        />
        <KpiTile
          label="Admins"
          value={kpis.elevated}
          icon={<RefShieldIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={FILL}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <SectionPanel accent={ACCENT} title="Por papel" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Clique em uma barra para filtrar por papel</p>
          {loading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : roleData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o período.</p>
          ) : (
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={roleData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
                  <XAxis
                    dataKey="name"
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
                    formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Usuários"]}
                  />
                  <Bar
                    dataKey="count"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={40}
                    label={{ position: "top", fontSize: 10, fill: chartTheme.axisTick }}
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const row = roleData[index];
                      if (!row) return;
                      onToggleRole(selectedRole === row.role ? "ALL" : row.role);
                    }}
                  >
                    {roleData.map((entry, index) => (
                      <Cell
                        key={entry.role}
                        fill={chartTheme.palette[index % chartTheme.palette.length]}
                        opacity={selectedRole !== "ALL" && selectedRole !== entry.role ? 0.35 : 1}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionPanel>

        <SectionPanel accent={ACCENT} title="Status de acesso" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Clique para filtrar ativos ou bloqueados</p>
          {loading ? (
            <Skeleton className="h-48 w-full rounded-xl" />
          ) : statusData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o período.</p>
          ) : (
            <div className="flex h-48 flex-col justify-between">
              <div className="relative h-32">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={32}
                      outerRadius={52}
                      paddingAngle={2}
                      className="cursor-pointer outline-none"
                      onClick={(_, index) => {
                        const slice = statusData[index];
                        if (!slice) return;
                        onToggleStatus(selectedStatus === slice.key ? "ALL" : slice.key);
                      }}
                    >
                      {statusData.map((entry) => (
                        <Cell
                          key={entry.key}
                          fill={entry.color}
                          opacity={selectedStatus !== "ALL" && selectedStatus !== entry.key ? 0.35 : 1}
                          stroke="transparent"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value, name) => [
                        `${Number(value).toLocaleString("pt-BR")} usuários`,
                        String(name),
                      ]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-lg font-bold leading-none text-ink tabular-nums">
                    {statusData.reduce((sum, entry) => sum + entry.value, 0)}
                  </span>
                  <span className="mt-0.5 text-[10px] text-ink-muted">total</span>
                </div>
              </div>
              <div className="flex justify-center gap-4 border-t border-line pt-2">
                {statusData.map((entry) => {
                  const total = statusData.reduce((sum, item) => sum + item.value, 0) || 1;
                  const percent = Math.round((entry.value / total) * 100);
                  return (
                    <button
                      key={entry.key}
                      type="button"
                      onClick={() => onToggleStatus(selectedStatus === entry.key ? "ALL" : entry.key)}
                      className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary hover:text-ink motion-fast"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: entry.color }}
                        aria-hidden="true"
                      />
                      <span>{entry.name}</span>
                      <strong className="tabular-nums text-ink">{entry.value.toLocaleString("pt-BR")}</strong>
                      <span className="tabular-nums text-ink-muted">({percent}%)</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </SectionPanel>
      </div>
    </div>
  );
};
