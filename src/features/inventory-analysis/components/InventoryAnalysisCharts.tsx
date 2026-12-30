import { AlertTriangle, PieChart as PieChartIcon } from "lucide-react";
import React, { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { useTheme } from "@/contexts/ThemeContext.js";
import { SectionCardHeader } from "@/shared/components";
import { designTokens } from "@/theme/tokens.js";

import type { StockIndicators, StockPublication } from "../types.js";

const situationColors = {
  esgotadas: "#ef4444",
  emAlerta: "#f59e0b",
  normal: "#22c55e",
  inativas: "#94a3b8",
};

interface InventoryAnalysisChartsProps {
  indicators: StockIndicators;
  criticalPublications: StockPublication[];
}

export const InventoryAnalysisCharts: React.FC<InventoryAnalysisChartsProps> = ({
  indicators,
  criticalPublications,
}) => {
  const { resolvedTheme } = useTheme();
  const theme = designTokens.charts[resolvedTheme];
  const tooltipStyle = {
    backgroundColor: theme.tooltipBg,
    border: `1px solid ${theme.tooltipBorder}`,
    borderRadius: "12px",
    color: theme.tooltipText,
    fontSize: "12px",
  };
  const situationData = useMemo(
    () =>
      [
        { name: "Esgotadas", value: indicators.esgotadas, fill: situationColors.esgotadas },
        { name: "Em alerta", value: indicators.emAlerta, fill: situationColors.emAlerta },
        { name: "Normal", value: indicators.normal, fill: situationColors.normal },
        { name: "Inativas", value: indicators.inativas, fill: situationColors.inativas },
      ].filter((entry) => entry.value > 0),
    [indicators]
  );
  const criticalData = useMemo(
    () =>
      criticalPublications.map((publication) => ({
        nome:
          publication.publicacao.length > 18
            ? `${publication.publicacao.slice(0, 17)}…`
            : publication.publicacao,
        disponiveis: publication.quantidadeDisponivel,
        minimo: publication.estoqueMinimo,
      })),
    [criticalPublications]
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <SectionCardHeader
          icon={PieChartIcon}
          title="Situação das publicações"
          description="Distribuição das publicações por situação"
        />
        <div className="h-64 p-4">
          {situationData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-ink-muted">
              Não há dados para exibir.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={situationData} dataKey="value" nameKey="name" innerRadius={62} outerRadius={96}>
                  {situationData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value) => [String(value ?? 0), "Publicações"]}
                />
                <Legend verticalAlign="bottom" height={28} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-line bg-surface">
        <SectionCardHeader
          icon={AlertTriangle}
          tone="warning"
          title="Publicações mais críticas"
          description="Exemplares disponíveis comparados ao limite mínimo"
        />
        <div className="h-64 p-4">
          {criticalData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-ink-muted">
              Nenhuma publicação esgotada ou em alerta.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={criticalData}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 8, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={theme.grid} />
                <XAxis type="number" allowDecimals={false} tick={{ fill: theme.axisTick, fontSize: 11 }} />
                <YAxis
                  type="category"
                  dataKey="nome"
                  width={95}
                  tick={{ fill: theme.axisTick, fontSize: 10 }}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend />
                <Bar
                  dataKey="disponiveis"
                  name="Disponíveis"
                  fill={situationColors.emAlerta}
                  radius={[0, 4, 4, 0]}
                />
                <Bar dataKey="minimo" name="Mínimo" fill={theme.palette[0]} radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
    </div>
  );
};
