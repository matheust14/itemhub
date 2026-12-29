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
  RefChartIcon,
  RefCubeIcon,
  RefFileIcon,
} from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { Category, Item } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

type ItemsStatusFilter = "" | "DISPONIVEL" | "ESTOQUE_BAIXO" | "INDISPONIVEL";

interface ItemsAnalyticsProps {
  items: Item[];
  categories: Category[];
  loading: boolean;
  selectedStatus: ItemsStatusFilter;
  selectedCategory: string;
  onToggleStatus: (status: ItemsStatusFilter) => void;
  onToggleCategory: (categoryId: string) => void;
}

const STATUS_COLORS: Record<Exclude<ItemsStatusFilter, "">, string> = {
  DISPONIVEL: "#10B981",
  ESTOQUE_BAIXO: "#D97706",
  INDISPONIVEL: "#DC2626",
};

const STATUS_LABELS: Record<Exclude<ItemsStatusFilter, "">, string> = {
  DISPONIVEL: "Disponível",
  ESTOQUE_BAIXO: "Abaixo do mínimo",
  INDISPONIVEL: "Indisponível",
};

const ITEMS_ACCENT = SECTION_TONES.items.accent;
const ITEMS_FILL = "#1E40AF";

export const ItemsAnalytics: React.FC<ItemsAnalyticsProps> = ({
  items,
  categories,
  loading,
  selectedStatus,
  selectedCategory,
  onToggleStatus,
  onToggleCategory,
}) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];

  const kpis = useMemo(() => {
    const totalTitles = items.length;
    const totalUnits = items.reduce((sum, item) => sum + item.quantity, 0);
    const alertCount = items.filter(
      (item) => item.status === "ESTOQUE_BAIXO" || item.status === "INDISPONIVEL"
    ).length;
    const avgUnits = totalTitles > 0 ? Math.round(totalUnits / totalTitles) : 0;
    return { totalTitles, totalUnits, alertCount, avgUnits };
  }, [items]);

  const statusData = useMemo(() => {
    const counts: Record<Exclude<ItemsStatusFilter, "">, number> = {
      DISPONIVEL: 0,
      ESTOQUE_BAIXO: 0,
      INDISPONIVEL: 0,
    };
    for (const item of items) {
      if (item.status in counts) {
        counts[item.status as Exclude<ItemsStatusFilter, "">] += 1;
      }
    }
    return (Object.keys(counts) as Array<Exclude<ItemsStatusFilter, "">>)
      .map((status) => ({
        status,
        name: STATUS_LABELS[status],
        value: counts[status],
      }))
      .filter((entry) => entry.value > 0);
  }, [items]);

  const categoryData = useMemo(() => {
    const categoryNames = new Map(categories.map((c) => [c.id, c.name]));
    const groups = new Map<
      string,
      { categoryId: string; name: string; fullName: string; quantidade: number }
    >();

    for (const item of items) {
      const fullName = categoryNames.get(item.categoryId) || item.category?.name || "Geral";
      const key = item.categoryId || fullName;
      const current = groups.get(key) || {
        categoryId: item.categoryId,
        name: fullName.length > 14 ? `${fullName.slice(0, 12)}…` : fullName,
        fullName,
        quantidade: 0,
      };
      current.quantidade += item.quantity;
      groups.set(key, current);
    }

    return Array.from(groups.values())
      .sort((a, b) => b.quantidade - a.quantidade)
      .slice(0, 6);
  }, [items, categories]);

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
          value={kpis.totalTitles}
          icon={<RefFileIcon size={20} strokeWidth={1.7} />}
          accent={ITEMS_ACCENT}
          fill={ITEMS_FILL}
        />
        <KpiTile
          label="Volume"
          value={`${kpis.totalUnits.toLocaleString("pt-BR")} un`}
          icon={<RefCubeIcon size={20} strokeWidth={1.7} />}
          accent={ITEMS_ACCENT}
          fill={ITEMS_FILL}
        />
        <KpiTile
          label="Em alerta"
          value={kpis.alertCount}
          icon={<RefBellIcon size={20} strokeWidth={1.7} />}
          accent="#FBBF24"
        />
        <KpiTile
          label="Média"
          value={`${kpis.avgUnits.toLocaleString("pt-BR")} un`}
          icon={<RefChartIcon size={20} strokeWidth={1.7} />}
          accent={ITEMS_ACCENT}
          fill={ITEMS_FILL}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <SectionPanel accent={ITEMS_ACCENT} title="Por situação" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Clique em uma fatia para filtrar a lista</p>
          {loading ? (
            <Skeleton className="h-52 w-full rounded-xl" />
          ) : statusData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem publicações para exibir.</p>
          ) : (
            <div className="flex h-52 flex-col justify-between">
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
                      className="cursor-pointer outline-none"
                      onClick={(_, index) => {
                        const slice = statusData[index];
                        if (!slice) return;
                        onToggleStatus(selectedStatus === slice.status ? "" : slice.status);
                      }}
                    >
                      {statusData.map((entry) => (
                        <Cell
                          key={entry.status}
                          fill={STATUS_COLORS[entry.status]}
                          opacity={selectedStatus && selectedStatus !== entry.status ? 0.35 : 1}
                          stroke="transparent"
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={tooltipStyle}
                      formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Publicações"]}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-3 border-t border-line pt-2">
                {statusData.map((entry) => (
                  <button
                    key={entry.status}
                    type="button"
                    onClick={() => onToggleStatus(selectedStatus === entry.status ? "" : entry.status)}
                    className={`inline-flex items-center gap-1.5 text-[11px] motion-fast ${
                      selectedStatus === entry.status
                        ? "font-semibold text-ink"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: STATUS_COLORS[entry.status] }}
                      aria-hidden="true"
                    />
                    <span>{entry.name}</span>
                    <strong className="tabular-nums text-ink">{entry.value.toLocaleString("pt-BR")}</strong>
                  </button>
                ))}
              </div>
            </div>
          )}
        </SectionPanel>

        <SectionPanel accent={ITEMS_ACCENT} title="Por categoria" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Clique em uma barra para filtrar por categoria</p>
          {loading ? (
            <Skeleton className="h-52 w-full rounded-xl" />
          ) : categoryData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Nenhuma categoria com exemplares.</p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
                  <Bar
                    dataKey="quantidade"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                    className="cursor-pointer"
                    onClick={(_, index) => {
                      const row = categoryData[index];
                      if (!row?.categoryId) return;
                      onToggleCategory(selectedCategory === row.categoryId ? "" : row.categoryId);
                    }}
                  >
                    {categoryData.map((entry, index) => (
                      <Cell
                        key={`item-cat-${entry.categoryId || index}`}
                        fill={chartTheme.palette[index % chartTheme.palette.length]}
                        opacity={selectedCategory && selectedCategory !== entry.categoryId ? 0.35 : 1}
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
