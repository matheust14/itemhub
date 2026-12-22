import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { designTokens } from "@/theme/tokens.js";

import type { DashboardChartRow, DashboardMovementChartRow } from "../types.js";

export type { DashboardChartRow, DashboardMovementChartRow } from "../types.js";

interface DashboardDetailChartsProps {
  isMovementView: boolean;
  chartTitle: string;
  movementTimeline: DashboardMovementChartRow[];
  groupedItems: DashboardChartRow[];
  statusData: Array<{ name: string; count: number }>;
  movementTypeData: Array<{ name: string; count: number }>;
  chartTheme: (typeof designTokens.charts)[keyof typeof designTokens.charts];
  tooltipContentStyle: React.CSSProperties;
}

function chartLabel(value: string, maxLength = 16): string {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}…` : value;
}

export const DashboardDetailCharts: React.FC<DashboardDetailChartsProps> = ({
  isMovementView,
  chartTitle,
  movementTimeline,
  groupedItems,
  statusData,
  movementTypeData,
  chartTheme,
  tooltipContentStyle,
}) => {
  const distributionData = isMovementView ? movementTypeData : statusData;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="overflow-x-clip rounded-2xl border border-line bg-surface p-4">
        <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">{chartTitle}</h3>
            <p className="text-xs text-ink-muted">
              {isMovementView ? "Contagem e variação líquida de exemplares" : "Quantidade atual cadastrada"}
            </p>
          </div>
        </div>
        <div className="h-60 w-full">
          {isMovementView ? (
            movementTimeline.length === 0 ? (
              <div className="flex h-full items-center justify-center text-center text-sm text-ink-muted">
                Nenhuma movimentação neste período.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={movementTimeline} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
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
                  <Line
                    type="monotone"
                    dataKey="movementCount"
                    name="Movimentações"
                    stroke={chartTheme.palette[0]}
                    strokeWidth={2.5}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="netQuantity"
                    name="Variação líquida"
                    stroke={chartTheme.palette[1]}
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            )
          ) : groupedItems.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-sm text-ink-muted">
              Nenhum item para exibir com os filtros selecionados.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupedItems} margin={{ top: 8, right: 8, left: -18, bottom: 18 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
                <XAxis
                  dataKey="name"
                  interval={0}
                  angle={-18}
                  textAnchor="end"
                  height={48}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: chartTheme.axisTick, fontSize: 10 }}
                  tickFormatter={(value: string) => chartLabel(value, 14)}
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
                  dataKey="quantity"
                  name="Exemplares"
                  fill={chartTheme.palette[0]}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
                <Bar
                  dataKey="count"
                  name="Títulos"
                  fill={chartTheme.palette[1]}
                  radius={[6, 6, 0, 0]}
                  maxBarSize={42}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="overflow-x-clip rounded-2xl border border-line bg-surface p-4">
        <h3 className="text-sm font-semibold text-ink">
          {isMovementView ? "Distribuição por tipo" : "Distribuição por situação"}
        </h3>
        <p className="mb-3 text-xs text-ink-muted">
          {isMovementView ? "Movimentações no período selecionado" : "Quantidade atual de títulos"}
        </p>
        <div className="h-60 w-full">
          {distributionData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-center text-sm text-ink-muted">
              Sem dados para exibir a distribuição.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distributionData}
                  dataKey="count"
                  nameKey="name"
                  cx="50%"
                  cy="46%"
                  innerRadius={56}
                  outerRadius={86}
                  paddingAngle={3}
                >
                  {distributionData.map((entry, index) => (
                    <Cell key={entry.name} fill={chartTheme.palette[index % chartTheme.palette.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={tooltipContentStyle} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
    </div>
  );
};
