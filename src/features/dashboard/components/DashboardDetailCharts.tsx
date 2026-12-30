import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { designTokens } from "@/theme/tokens.js";

import type { DashboardChartRow, DashboardMovementFlowRow } from "../types.js";

export type { DashboardChartRow, DashboardMovementFlowRow } from "../types.js";

interface DashboardDetailChartsProps {
  isMovementView: boolean;
  chartTitle: string;
  groupedItems: DashboardChartRow[];
  movementFlow: DashboardMovementFlowRow[];
  /** cor de destaque do painel (hex, já resolvida para o tema) */
  accentColor: string;
  chartTheme: (typeof designTokens.charts)[keyof typeof designTokens.charts];
  tooltipContentStyle: React.CSSProperties;
}

function formatNumber(value: number): string {
  return value.toLocaleString("pt-BR");
}

function chartLabel(value: string, maxLength = 22): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

export const DashboardDetailCharts: React.FC<DashboardDetailChartsProps> = ({
  isMovementView,
  chartTitle,
  groupedItems,
  movementFlow,
  accentColor,
  chartTheme,
  tooltipContentStyle,
}) => {
  return (
    <section
      className="overflow-x-clip rounded-2xl border border-line bg-surface p-4"
      aria-label={chartTitle}
    >
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-ink">{chartTitle}</h3>
        <p className="text-xs text-ink-muted">
          {isMovementView
            ? "Exemplares que entraram e saíram no período"
            : "Quantidade de exemplares por categoria"}
        </p>
      </div>

      <div className="h-64 w-full sm:h-72">
        {isMovementView ? (
          movementFlow.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-sm text-ink-muted">
              Sem movimentações no período.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={movementFlow} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
                <Tooltip contentStyle={tooltipContentStyle} />
                <Legend />
                <Bar
                  dataKey="entradas"
                  name="Entradas"
                  fill={chartTheme.palette[0]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
                <Bar
                  dataKey="saidas"
                  name="Saídas"
                  fill={chartTheme.palette[1]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={28}
                />
              </BarChart>
            </ResponsiveContainer>
          )
        ) : groupedItems.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-ink-muted">
            Nenhum item para exibir com os filtros selecionados.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={groupedItems}
              layout="vertical"
              margin={{ top: 4, right: 16, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chartTheme.grid} />
              <XAxis
                type="number"
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
                tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={110}
                axisLine={false}
                tickLine={false}
                tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
                tickFormatter={(value: string) => chartLabel(value)}
              />
              <Tooltip
                contentStyle={tooltipContentStyle}
                formatter={(value) => [formatNumber(Number(value)), "Exemplares"]}
              />
              <Bar
                dataKey="quantity"
                name="Exemplares"
                fill={accentColor}
                radius={[0, 6, 6, 0]}
                maxBarSize={18}
              />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
};
