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
import { ChartCard } from "@/shared/components";
import type { StockMovement } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

interface ItemDetailAnalyticsProps {
  movements: StockMovement[];
}

export const ItemDetailAnalytics: React.FC<ItemDetailAnalyticsProps> = ({ movements }) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];

  const balanceSeries = useMemo(() => {
    return [...movements]
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .map((m) => {
        const d = new Date(m.createdAt);
        return {
          label: Number.isNaN(d.getTime())
            ? "—"
            : d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
          quantidade: m.nextQuantity ?? 0,
        };
      });
  }, [movements]);

  const typeTotals = useMemo(() => {
    let entradas = 0;
    let saidas = 0;
    let ajustes = 0;
    for (const m of movements) {
      if (m.type === "ENTRADA") entradas += m.quantity;
      else if (m.type === "SAIDA") saidas += m.quantity;
      else ajustes += 1;
    }
    return [
      { name: "Entradas (un.)", valor: entradas, color: "#10B981" },
      { name: "Saídas (un.)", valor: saidas, color: "#DC2626" },
      { name: "Ajustes (reg.)", valor: ajustes, color: "#D97706" },
    ].filter((entry) => entry.valor > 0);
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
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <ChartCard
        title="Evolução da quantidade"
        subtitle="Histórico de quantidade após cada lançamento"
        empty={balanceSeries.length === 0}
        emptyTitle="Sem histórico suficiente"
        emptyDescription="Registre movimentações para acompanhar a quantidade de exemplares."
        heightClass="h-48"
        delayIndex={0}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={balanceSeries} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
              formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Exemplares"]}
            />
            <Area
              type="monotone"
              dataKey="quantidade"
              stroke={chartTheme.palette[0]}
              strokeWidth={2}
              fill={chartTheme.palette[0]}
              fillOpacity={0.14}
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard
        title="Resumo de movimentações"
        subtitle="Totais acumulados neste item"
        empty={typeTotals.length === 0}
        emptyTitle="Nenhuma operação registrada"
        heightClass="h-48"
        delayIndex={1}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={typeTotals} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
              formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Total"]}
            />
            <Bar dataKey="valor" radius={[6, 6, 0, 0]} maxBarSize={44}>
              {typeTotals.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
};
