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
import { KpiTile, SectionPanel, Skeleton } from "@/shared/components";
import {
  RefChartIcon,
  RefClockIcon,
  RefDownloadIcon,
  RefUploadIcon,
} from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { StockMovement } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

interface MovementsAnalyticsProps {
  movements: StockMovement[];
  loading: boolean;
  selectedType: StockMovement["type"] | "";
  onToggleType: (type: StockMovement["type"] | "") => void;
}

const TYPE_COLORS: Record<StockMovement["type"], string> = {
  ENTRADA: "#4ADE80",
  SAIDA: "#F87171",
  AJUSTE: "#FBBF24",
};

const TYPE_LABELS: Record<StockMovement["type"], string> = {
  ENTRADA: "Entradas",
  SAIDA: "Saídas",
  AJUSTE: "Ajustes",
};

const ACCENT = SECTION_TONES.movements.accent;
const ACCENT_FILL = "#0F766E";

export const MovementsAnalytics: React.FC<MovementsAnalyticsProps> = ({
  movements,
  loading,
  selectedType,
  onToggleType,
}) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];

  const kpis = useMemo(() => {
    let entriesQty = 0;
    let exitsQty = 0;
    for (const m of movements) {
      if (m.type === "ENTRADA") entriesQty += m.quantity;
      else if (m.type === "SAIDA") exitsQty += m.quantity;
    }
    return {
      totalCount: movements.length,
      entriesQty,
      exitsQty,
      netQty: entriesQty - exitsQty,
    };
  }, [movements]);

  const timelineData = useMemo(() => {
    const groups = new Map<string, { key: string; label: string; entradas: number; saidas: number }>();
    const ordered = [...movements].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
    );
    for (const m of ordered) {
      const d = new Date(m.createdAt);
      if (Number.isNaN(d.getTime())) continue;
      const key = d.toISOString().slice(0, 10);
      const current = groups.get(key) || {
        key,
        label: d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
        entradas: 0,
        saidas: 0,
      };
      if (m.type === "ENTRADA") current.entradas += m.quantity;
      else if (m.type === "SAIDA") current.saidas += m.quantity;
      groups.set(key, current);
    }
    return Array.from(groups.values());
  }, [movements]);

  const typeData = useMemo(() => {
    const counts: Record<StockMovement["type"], number> = { ENTRADA: 0, SAIDA: 0, AJUSTE: 0 };
    for (const m of movements) {
      if (m.type in counts) counts[m.type] += 1;
    }
    return (Object.keys(counts) as Array<StockMovement["type"]>)
      .map((type) => ({
        type,
        name: TYPE_LABELS[type],
        operacoes: counts[type],
      }))
      .filter((entry) => entry.operacoes > 0);
  }, [movements]);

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
          label="Operações"
          value={kpis.totalCount}
          icon={<RefClockIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
        <KpiTile
          label="Entradas"
          value={`+${kpis.entriesQty.toLocaleString("pt-BR")}`}
          icon={<RefDownloadIcon size={20} strokeWidth={1.7} />}
          accent="#4ADE80"
        />
        <KpiTile
          label="Saídas"
          value={`−${kpis.exitsQty.toLocaleString("pt-BR")}`}
          icon={<RefUploadIcon size={20} strokeWidth={1.7} />}
          accent="#F87171"
        />
        <KpiTile
          label="Variação"
          value={`${kpis.netQty >= 0 ? "+" : ""}${kpis.netQty.toLocaleString("pt-BR")}`}
          icon={<RefChartIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <SectionPanel accent={ACCENT} title="Entradas e saídas" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Volume diário nas movimentações carregadas</p>
          {loading ? (
            <Skeleton className="h-52 w-full rounded-xl" />
          ) : timelineData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o período.</p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={timelineData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
                    formatter={(value, name) => [
                      Number(value).toLocaleString("pt-BR"),
                      name === "entradas" ? "Entradas" : "Saídas",
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="entradas"
                    stroke={TYPE_COLORS.ENTRADA}
                    strokeWidth={2}
                    fill={TYPE_COLORS.ENTRADA}
                    fillOpacity={0.14}
                  />
                  <Area
                    type="monotone"
                    dataKey="saidas"
                    stroke={TYPE_COLORS.SAIDA}
                    strokeWidth={2}
                    fill={TYPE_COLORS.SAIDA}
                    fillOpacity={0.12}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionPanel>

        <SectionPanel
          accent={ACCENT}
          title="Operações por tipo"
          className="min-w-0"
        >
          <p className="mb-3 text-xs text-ink-muted">Clique em uma barra para filtrar por operação</p>
          {loading ? (
            <Skeleton className="h-52 w-full rounded-xl" />
          ) : typeData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para o período.</p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={typeData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
                    formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Operações"]}
                  />
                  <Bar
                    dataKey="operacoes"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={44}
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const row = typeData[index];
                      if (!row) return;
                      onToggleType(selectedType === row.type ? "" : row.type);
                    }}
                  >
                    {typeData.map((entry) => (
                      <Cell
                        key={entry.type}
                        fill={TYPE_COLORS[entry.type]}
                        opacity={selectedType && selectedType !== entry.type ? 0.35 : 1}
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
