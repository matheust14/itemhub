import { FileText, History, Layers, MapPin, Tags, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Card, EmptyState } from "@/shared/components";
import { designTokens } from "@/theme/tokens.js";

import type { DashboardDetailKind } from "./DashboardDetail.js";

export interface DashboardChartPoint {
  name: string;
  fullName: string;
  quantidade: number;
}

export interface DashboardActivity {
  id: string;
  itemId: string;
  itemName: string;
  userName: string;
  action: string;
  createdAt: string;
}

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

export function DashboardInventoryChart({
  chartData,
  chartTheme,
}: {
  chartData: DashboardChartPoint[];
  chartTheme: DashboardChartTheme;
}) {
  return (
    <Card className="lg:col-span-2 flex flex-col justify-between">
      <div className="flex justify-between items-center mb-4">
        <div>
          <h3 className="font-display font-semibold text-sm text-ink flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary-text" />
            Estoque dos itens atualizados recentemente
          </h3>
          <p className="text-xs text-ink-muted mt-0.5">
            Comparativo de volume físico dos títulos mais recentes
          </p>
        </div>
        <span className="text-[11px] bg-surface-muted px-2.5 py-1 rounded-full text-ink-secondary font-medium border border-line">
          Tempo real
        </span>
      </div>

      <div className="w-full h-52 bg-surface-muted/40 rounded-xl border border-line p-3">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-xs text-ink-muted">
            Sem dados suficientes para exibir o gráfico.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
              />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: chartTheme.axisTick, fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: chartTheme.tooltipBg,
                  border: `1px solid ${chartTheme.tooltipBorder}`,
                  borderRadius: "12px",
                  fontSize: "12px",
                  color: chartTheme.tooltipText,
                  boxShadow: "var(--ih-shadow-md)",
                }}
                itemStyle={{ color: chartTheme.palette[0], fontWeight: 600 }}
                cursor={{ fill: chartTheme.cursorFill }}
                formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Exemplares"]}
                labelFormatter={(_, props) => props[0]?.payload?.fullName || ""}
              />
              <Bar dataKey="quantidade" radius={[6, 6, 0, 0]} maxBarSize={44}>
                {chartData.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={chartTheme.palette[index % chartTheme.palette.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  );
}

export function DashboardQuickAccess({
  categoryCount,
  locationCount,
  onOpenDetail,
}: {
  categoryCount: number;
  locationCount: number;
  onOpenDetail: (kind: DashboardDetailKind) => void;
}) {
  return (
    <Card className="flex flex-col justify-between">
      <div>
        <h3 className="font-display font-semibold text-sm text-ink flex items-center gap-2">
          <Layers className="w-4 h-4 text-primary-text" />
          Acesso rápido
        </h3>
        <p className="text-xs text-ink-muted mt-0.5 mb-4">Atalhos para as rotinas principais</p>
      </div>

      <div className="grid grid-cols-2 gap-3 my-auto">
        <button
          type="button"
          onClick={() => onOpenDetail("categories")}
          className="min-h-[44px] p-3.5 text-left bg-surface-muted/50 hover:bg-surface-muted active:scale-[0.98] border border-line hover:border-line-strong rounded-xl group motion-fast touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <Tags className="w-4 h-4 text-primary-text mb-2" />
          <span className="text-sm font-semibold text-ink block tabular-nums">{categoryCount}</span>
          <span className="text-xs text-ink-secondary">Categorias</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDetail("locations")}
          className="min-h-[44px] p-3.5 text-left bg-surface-muted/50 hover:bg-surface-muted active:scale-[0.98] border border-line hover:border-line-strong rounded-xl group motion-fast touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <MapPin className="w-4 h-4 text-accent mb-2" />
          <span className="text-sm font-semibold text-ink block tabular-nums">{locationCount}</span>
          <span className="text-xs text-ink-secondary">Estantes</span>
        </button>

        <button
          type="button"
          onClick={() => onOpenDetail("movements")}
          className="min-h-[44px] p-3.5 text-left bg-surface-muted/50 hover:bg-surface-muted active:scale-[0.98] border border-line hover:border-line-strong rounded-xl group motion-fast touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
        >
          <History className="w-4 h-4 text-success mb-2" />
          <span className="text-sm font-semibold text-ink block">Movimentações</span>
          <span className="text-xs text-ink-secondary">Entradas e saídas</span>
        </button>

        <Link
          to="/reports"
          className="p-3.5 bg-surface-muted/50 hover:bg-surface-muted border border-line hover:border-line-strong rounded-xl group motion-fast"
        >
          <FileText className="w-4 h-4 text-warning mb-2" />
          <span className="text-sm font-semibold text-ink block">Relatórios PDF</span>
          <span className="text-xs text-ink-secondary">Inventário &amp; CSV</span>
        </Link>
      </div>
    </Card>
  );
}

export function DashboardRecentActivity({ activity }: { activity: DashboardActivity[] }) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="font-display font-semibold text-sm text-ink">Atividade recente</h3>
          <p className="text-xs text-ink-muted mt-0.5">Últimos cadastros, edições e movimentações</p>
        </div>
        <Link to="/movements" className="text-xs text-primary-text hover:underline font-medium">
          Ver movimentações →
        </Link>
      </div>

      <div className="divide-y divide-line">
        {activity.length === 0 ? (
          <EmptyState
            icon={<History className="w-5 h-5" />}
            title="Nenhuma atividade registrada"
            description="As movimentações e cadastros recentes aparecerão aqui."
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
