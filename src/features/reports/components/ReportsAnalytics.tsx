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
import { AnimatedNumber, ChartCard } from "@/shared/components";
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
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ih-stat ih-stat--neutral rounded-xl border border-line px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Títulos no recorte
          </span>
          <span className="text-lg font-semibold text-ink mt-1 block">
            <AnimatedNumber value={kpis.titles} />
          </span>
        </div>
        <div className="ih-stat ih-stat--info rounded-xl border border-line px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Exemplares somados
          </span>
          <span className="text-lg font-semibold text-ink mt-1 block">
            <AnimatedNumber value={kpis.units} />
          </span>
        </div>
        <div
          className={`ih-stat rounded-xl border border-line px-4 py-3 ${
            kpis.alerts > 0 ? "ih-stat--warning" : "ih-stat--success"
          }`}
        >
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Em alerta / zerados
          </span>
          <span
            className={`text-lg font-semibold mt-1 block ${kpis.alerts > 0 ? "text-warning" : "text-success"}`}
          >
            <AnimatedNumber value={kpis.alerts} />
          </span>
        </div>
        <div className="ih-stat ih-stat--neutral rounded-xl border border-line px-4 py-3">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Estantes com exemplares
          </span>
          <span className="text-lg font-semibold text-ink mt-1 block">
            <AnimatedNumber value={kpis.activeLocs} />
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Composição por situação"
          subtitle="Proporção do inventário exibido"
          loading={loading}
          empty={statusData.length === 0}
          heightClass="h-52"
          delayIndex={0}
        >
          <div className="h-full flex flex-col justify-between">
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
            <div className="flex flex-wrap justify-center gap-3 pt-2 border-t border-line">
              {statusData.map((entry) => (
                <span
                  key={entry.status}
                  className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: STATUS_COLORS[entry.status] }}
                    aria-hidden="true"
                  />
                  <span>{entry.name}</span>
                  <strong className="tabular-nums text-ink">{entry.value.toLocaleString("pt-BR")}</strong>
                </span>
              ))}
            </div>
          </div>
        </ChartCard>

        <ChartCard
          title="Volume por estante / local"
          subtitle="Distribuição física das publicações listadas"
          loading={loading}
          empty={locationData.length === 0}
          heightClass="h-52"
          delayIndex={1}
        >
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
        </ChartCard>
      </div>
    </div>
  );
};
