import { AlertTriangle, History } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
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

import { Badge, Card, ChartCard, EmptyState } from "@/shared/components";
import type { Item } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

import type {
  DashboardActivity,
  DashboardCategoryBar,
  DashboardChartPoint,
  DashboardItemStatus,
  DashboardStatusSlice,
  DashboardTrendPoint,
} from "../types.js";

export type { DashboardActivity, DashboardChartPoint } from "../types.js";

type DashboardChartTheme = (typeof designTokens.charts)[keyof typeof designTokens.charts];

function formatRelativeTime(value: string): string {
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "data indisponível";
  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const formatter = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
  const absoluteSeconds = Math.abs(seconds);
  if (absoluteSeconds < 60) return formatter.format(seconds, "second");
  if (absoluteSeconds < 3600) return formatter.format(Math.round(seconds / 60), "minute");
  if (absoluteSeconds < 86400) return formatter.format(Math.round(seconds / 3600), "hour");
  return formatter.format(Math.round(seconds / 86400), "day");
}

function tooltipBoxStyle(chartTheme: DashboardChartTheme): React.CSSProperties {
  return {
    backgroundColor: chartTheme.tooltipBg,
    border: `1px solid ${chartTheme.tooltipBorder}`,
    borderRadius: "10px",
    fontSize: "12px",
    color: chartTheme.tooltipText,
    boxShadow: "var(--ih-shadow-md)",
  };
}

export function DashboardTrendChart({
  data,
  chartTheme,
  loading,
}: {
  data: DashboardTrendPoint[];
  chartTheme: DashboardChartTheme;
  loading: boolean;
}) {
  const hasMovements = data.some((d) => d.entradas > 0 || d.saidas > 0);

  return (
    <ChartCard
      title="Tendência de movimentações"
      subtitle="Entradas e saídas de exemplares ao longo do período"
      loading={loading}
      empty={!hasMovements}
      emptyTitle="Sem movimentações no período"
      emptyDescription="Não há entradas ou saídas registradas neste intervalo."
      heightClass="h-64"
      delayIndex={0}
      className="lg:col-span-2"
      headerRight={
        <div className="flex items-center gap-3 text-[11px] text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-success-solid" aria-hidden="true" />
            Entradas
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
            Saídas
          </span>
        </div>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id="ih-grad-entradas" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10B981" stopOpacity={0.22} />
              <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="ih-grad-saidas" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={chartTheme.palette[0]} stopOpacity={0.22} />
              <stop offset="95%" stopColor={chartTheme.palette[0]} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            minTickGap={20}
            tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
          />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: chartTheme.axisTick, fontSize: 11 }} />
          <Tooltip
            contentStyle={tooltipBoxStyle(chartTheme)}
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
            fill="url(#ih-grad-entradas)"
          />
          <Area
            type="monotone"
            dataKey="saidas"
            stroke={chartTheme.palette[0]}
            strokeWidth={2}
            fill="url(#ih-grad-saidas)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function DashboardStatusChart({
  data,
  chartTheme,
  loading,
  onSelectStatus,
}: {
  data: DashboardStatusSlice[];
  chartTheme: DashboardChartTheme;
  loading: boolean;
  onSelectStatus: (status: DashboardItemStatus) => void;
}) {
  const statusColors: Record<DashboardItemStatus, string> = {
    DISPONIVEL: "#10B981",
    ESTOQUE_BAIXO: "#D97706",
    INDISPONIVEL: "#DC2626",
    INATIVO: "#64748B",
  };

  return (
    <ChartCard
      title="Situação das publicações"
      subtitle="Clique em uma fatia para filtrar"
      loading={loading}
      empty={data.length === 0}
      heightClass="h-64"
      delayIndex={1}
    >
      <div className="h-full flex flex-col justify-between">
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={44}
                outerRadius={68}
                paddingAngle={2}
                className="cursor-pointer outline-none"
                onClick={(_, index) => {
                  const slice = data[index];
                  if (slice?.status) onSelectStatus(slice.status);
                }}
              >
                {data.map((entry) => (
                  <Cell key={entry.status} fill={statusColors[entry.status]} stroke="transparent" />
                ))}
              </Pie>
              <Tooltip
                contentStyle={tooltipBoxStyle(chartTheme)}
                formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Títulos"]}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="flex flex-wrap justify-center gap-3 pt-2 border-t border-line">
          {data.map((entry) => (
            <button
              key={entry.status}
              type="button"
              onClick={() => onSelectStatus(entry.status)}
              className="inline-flex items-center gap-1.5 text-[11px] text-ink-secondary hover:text-ink motion-fast"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: statusColors[entry.status] }}
                aria-hidden="true"
              />
              <span>{entry.name}</span>
              <strong className="tabular-nums text-ink">{entry.value.toLocaleString("pt-BR")}</strong>
            </button>
          ))}
        </div>
      </div>
    </ChartCard>
  );
}

export function DashboardTopItemsChart({
  data,
  chartTheme,
  loading,
}: {
  data: DashboardChartPoint[];
  chartTheme: DashboardChartTheme;
  loading: boolean;
}) {
  return (
    <ChartCard
      title="Top 5 publicações por volume"
      subtitle="Títulos com maior quantidade de exemplares"
      loading={loading}
      empty={data.length === 0}
      heightClass="h-56"
      delayIndex={2}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 6, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chartTheme.grid} />
          <XAxis
            type="number"
            axisLine={false}
            tickLine={false}
            tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={100}
            axisLine={false}
            tickLine={false}
            tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
          />
          <Tooltip
            contentStyle={tooltipBoxStyle(chartTheme)}
            cursor={{ fill: chartTheme.cursorFill }}
            formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Exemplares"]}
            labelFormatter={(_, props) => props[0]?.payload?.fullName || ""}
          />
          <Bar dataKey="quantidade" radius={[0, 6, 6, 0]} maxBarSize={22} fill={chartTheme.palette[0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function DashboardCategoryChart({
  data,
  chartTheme,
  loading,
}: {
  data: DashboardCategoryBar[];
  chartTheme: DashboardChartTheme;
  loading: boolean;
}) {
  return (
    <ChartCard
      title="Volume por categoria"
      subtitle="Distribuição de exemplares entre categorias"
      loading={loading}
      empty={data.length === 0}
      heightClass="h-56"
      delayIndex={3}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
          />
          <YAxis axisLine={false} tickLine={false} tick={{ fill: chartTheme.axisTick, fontSize: 11 }} />
          <Tooltip
            contentStyle={tooltipBoxStyle(chartTheme)}
            cursor={{ fill: chartTheme.cursorFill }}
            formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Exemplares"]}
            labelFormatter={(_, props) => props[0]?.payload?.fullName || ""}
          />
          <Bar dataKey="quantidade" radius={[6, 6, 0, 0]} maxBarSize={36}>
            {data.map((_, index) => (
              <Cell key={`cat-${index}`} fill={chartTheme.palette[index % chartTheme.palette.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function DashboardAttentionList({ items, loading }: { items: Item[]; loading: boolean }) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-warning" />
            Atenção necessária
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Publicações esgotadas ou abaixo do mínimo de exemplares
          </p>
        </div>
        <Link
          to="/items?status=ESTOQUE_BAIXO"
          className="text-xs text-primary-text hover:underline font-medium shrink-0"
        >
          Ver todos →
        </Link>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          <div className="ih-skeleton h-11 w-full rounded-xl" />
          <div className="ih-skeleton h-11 w-full rounded-xl" />
          <div className="ih-skeleton h-11 w-full rounded-xl" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<AlertTriangle className="w-5 h-5" />}
          title="Nenhum item crítico"
          description="Todas as publicações estão acima do mínimo de exemplares."
          className="py-8"
        />
      ) : (
        <div className="divide-y divide-line">
          {items.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1">
              <div className="min-w-0">
                <Link
                  to={`/items/${item.id}`}
                  className="text-sm font-medium text-ink hover:text-primary-text motion-fast truncate block"
                >
                  {item.name}
                </Link>
                <span className="text-xs text-ink-muted tabular-nums">
                  Quantidade:{" "}
                  <strong className="text-ink-secondary">{item.quantity.toLocaleString("pt-BR")}</strong> /
                  Mín: {item.minQuantity.toLocaleString("pt-BR")}
                </span>
              </div>
              <Badge status={item.status} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

export function DashboardRecentActivity({ activity }: { activity: DashboardActivity[] }) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-ink">Atividade recente</h3>
          <p className="text-xs text-ink-muted mt-0.5">Últimos cadastros, edições e movimentações</p>
        </div>
        <Link to="/movements" className="text-xs text-primary-text hover:underline font-medium shrink-0">
          Ver movimentações →
        </Link>
      </div>

      <div className="divide-y divide-line">
        {activity.length === 0 ? (
          <EmptyState
            icon={<History className="w-5 h-5" />}
            title="Nenhuma atividade registrada"
            description="As movimentações e cadastros recentes aparecerão aqui."
            className="py-8"
          />
        ) : (
          activity.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-4 py-3 first:pt-1 last:pb-1">
              <div className="min-w-0">
                <p className="truncate text-sm text-ink-secondary">
                  <span className="font-semibold text-ink">{entry.userName}</span> {entry.action} em{" "}
                  <Link
                    to={`/items/${entry.itemId}`}
                    className="font-semibold text-primary-text hover:underline"
                  >
                    {entry.itemName}
                  </Link>
                </p>
                <time
                  dateTime={entry.createdAt}
                  title={new Date(entry.createdAt).toLocaleString("pt-BR")}
                  className="text-xs text-ink-muted"
                >
                  {formatRelativeTime(entry.createdAt)}
                </time>
              </div>
              <History className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
