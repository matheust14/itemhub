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
import { AnimatedNumber, ChartCard } from "@/shared/components";
import type { StockMovement } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

interface MovementsAnalyticsProps {
  movements: StockMovement[];
  loading: boolean;
  selectedType: StockMovement["type"] | "";
  onToggleType: (type: StockMovement["type"] | "") => void;
}

const TYPE_COLORS: Record<StockMovement["type"], string> = {
  ENTRADA: "#10B981",
  SAIDA: "#DC2626",
  AJUSTE: "#D97706",
};

const TYPE_LABELS: Record<StockMovement["type"], string> = {
  ENTRADA: "Entradas",
  SAIDA: "Saídas",
  AJUSTE: "Ajustes",
};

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
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="ih-stat ih-stat--info rounded-xl border border-line px-4 py-3 shadow-ih-xs">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Operações exibidas
          </span>
          <span className="text-xl font-semibold text-ink mt-1 block">
            <AnimatedNumber value={kpis.totalCount} />
          </span>
        </div>
        <div className="ih-stat ih-stat--success rounded-xl border border-line px-4 py-3 shadow-ih-xs">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Entradas (un.)
          </span>
          <span className="text-xl font-semibold text-success mt-1 block">
            +<AnimatedNumber value={kpis.entriesQty} />
          </span>
        </div>
        <div className="ih-stat ih-stat--danger rounded-xl border border-line px-4 py-3 shadow-ih-xs">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Saídas (un.)
          </span>
          <span className="text-xl font-semibold text-danger mt-1 block">
            −<AnimatedNumber value={kpis.exitsQty} />
          </span>
        </div>
        <div
          className={`ih-stat rounded-xl border border-line px-4 py-3 shadow-ih-xs ${
            kpis.netQty >= 0 ? "ih-stat--success" : "ih-stat--danger"
          }`}
        >
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Variação líquida
          </span>
          <span
            className={`text-xl font-semibold mt-1 block tabular-nums ${
              kpis.netQty >= 0 ? "text-success" : "text-danger"
            }`}
          >
            {kpis.netQty >= 0 ? "+" : ""}
            <AnimatedNumber value={kpis.netQty} />
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Evolução de entradas e saídas"
          subtitle="Volume diário nas movimentações carregadas"
          loading={loading}
          empty={timelineData.length === 0}
          heightClass="h-52"
          delayIndex={0}
        >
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
                stroke="#10B981"
                strokeWidth={2}
                fill="#10B981"
                fillOpacity={0.14}
              />
              <Area
                type="monotone"
                dataKey="saidas"
                stroke="#DC2626"
                strokeWidth={2}
                fill="#DC2626"
                fillOpacity={0.12}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Operações por tipo"
          subtitle="Clique em uma barra para filtrar por operação"
          loading={loading}
          empty={typeData.length === 0}
          heightClass="h-52"
          delayIndex={1}
        >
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
        </ChartCard>
      </div>
    </div>
  );
};
