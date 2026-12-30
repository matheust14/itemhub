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
  RefBellIcon,
  RefCubeIcon,
  RefFileIcon,
  RefLayersIcon,
} from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { Item, Location } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

interface ReportsAnalyticsProps {
  items: Item[];
  locations: Location[];
  loading: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  DISPONIVEL: "#10B981",
  ESTOQUE_BAIXO: "#D97706",
  INDISPONIVEL: "#DC2626",
};

const STATUS_LABELS: Record<string, string> = {
  DISPONIVEL: "Disponível",
  ESTOQUE_BAIXO: "Abaixo do mínimo",
  INDISPONIVEL: "Indisponível",
};

const ACCENT = SECTION_TONES.reports.accent;
const ACCENT_FILL = "#3730A3";

export const ReportsAnalytics: React.FC<ReportsAnalyticsProps> = ({ items, locations, loading }) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];

  const kpis = useMemo(() => {
    const titles = items.length;
    const units = items.reduce((sum, item) => sum + (item.quantity || 0), 0);
    const alerts = items.filter(
      (item) => item.status === "ESTOQUE_BAIXO" || item.status === "INDISPONIVEL"
    ).length;
    const activeLocs = new Set(items.map((item) => item.locationId).filter(Boolean)).size;
    return { titles, units, alerts, activeLocs };
  }, [items]);

  const statusData = useMemo(() => {
    const counts: Record<string, number> = { DISPONIVEL: 0, ESTOQUE_BAIXO: 0, INDISPONIVEL: 0 };
    for (const item of items) {
      if (item.status in counts) counts[item.status] += 1;
    }
    return Object.entries(counts)
      .map(([status, value]) => ({ status, name: STATUS_LABELS[status], value }))
      .filter((entry) => entry.value > 0);
  }, [items]);

  const locationData = useMemo(() => {
    const locNames = new Map(locations.map((l) => [l.id, l.name]));
    const groups = new Map<string, { name: string; fullName: string; quantidade: number }>();
    for (const item of items) {
      const fullName = locNames.get(item.locationId) || item.location?.name || "Geral";
      const current = groups.get(fullName) || {
        name: fullName.length > 14 ? `${fullName.slice(0, 12)}…` : fullName,
        fullName,
        quantidade: 0,
      };
      current.quantidade += item.quantity || 0;
      groups.set(fullName, current);
    }
    return Array.from(groups.values())
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 6);
  }, [items, locations]);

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
          label="Títulos"
          value={kpis.titles}
          icon={<RefFileIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
        <KpiTile
          label="Exemplares"
          value={kpis.units.toLocaleString("pt-BR")}
          icon={<RefCubeIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
        <KpiTile
          label="Em alerta"
          value={kpis.alerts}
          icon={<RefBellIcon size={20} strokeWidth={1.7} />}
          accent="#FBBF24"
        />
        <KpiTile
          label="Estantes"
          value={kpis.activeLocs}
          icon={<RefLayersIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <SectionPanel accent={ACCENT} title="Por situação" className="min-w-0">
          {loading ? (
            <Skeleton className="h-40 w-full rounded-xl" />
          ) : statusData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o recorte.</p>
          ) : (
            <div className="flex h-full flex-col justify-between">
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={36}
                      outerRadius={58}
                      paddingAngle={2}
                    >
                      {statusData.map((entry) => (
                        <Cell key={entry.status} fill={STATUS_COLORS[entry.status]} stroke="transparent" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Títulos"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-3 border-t border-line pt-2">
                {statusData.map((entry) => (
                  <span
                    key={entry.status}
                    className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary"
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: STATUS_COLORS[entry.status] }}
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

        <SectionPanel accent={ACCENT} title="Por estante" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Distribuição física das publicações listadas</p>
          {loading ? (
            <Skeleton className="h-52 w-full rounded-xl" />
          ) : locationData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o recorte.</p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={locationData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
                    formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Exemplares"]}
                    labelFormatter={(_, props) => props[0]?.payload?.fullName || ""}
                  />
                  <Bar dataKey="quantidade" radius={[6, 6, 0, 0]} maxBarSize={36}>
                    {locationData.map((_, index) => (
                      <Cell
                        key={`rep-loc-${index}`}
                        fill={chartTheme.palette[index % chartTheme.palette.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionPanel>
      </div>
    </div>
  );
};
