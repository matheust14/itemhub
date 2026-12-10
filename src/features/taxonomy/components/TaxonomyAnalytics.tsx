import React, { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useTheme } from "@/contexts/ThemeContext.js";
import { listItems } from "@/features/items";
import { AnimatedNumber, ChartCard } from "@/shared/components";
import type { Category, Item, Location } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

interface TaxonomyAnalyticsProps {
  categories: Category[];
  locations: Location[];
  taxonomyLoading: boolean;
}

export const TaxonomyAnalytics: React.FC<TaxonomyAnalyticsProps> = ({
  categories,
  locations,
  taxonomyLoading,
}) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];
  const [items, setItems] = useState<Item[]>([]);
  const [itemsLoading, setItemsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setItemsLoading(true);
    void listItems()
      .then((loaded) => {
        if (active) setItems(loaded);
      })
      .catch((error) => {
        console.warn("Não foi possível carregar os itens para os gráficos de taxonomia:", error);
      })
      .finally(() => {
        if (active) setItemsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categories.length, locations.length]);

  const totalUnits = useMemo(() => items.reduce((sum, item) => sum + (item.quantity || 0), 0), [items]);

  const categoryChartData = useMemo(() => {
    const counts = new Map<string, { name: string; fullName: string; titulos: number; exemplares: number }>();
    for (const cat of categories) {
      counts.set(cat.id, {
        name: cat.name.length > 16 ? `${cat.name.slice(0, 14)}…` : cat.name,
        fullName: cat.name,
        titulos: 0,
        exemplares: 0,
      });
    }
    for (const item of items) {
      const target = counts.get(item.categoryId);
      if (target) {
        target.titulos += 1;
        target.exemplares += item.quantity || 0;
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.exemplares - a.exemplares || b.titulos - a.titulos)
      .slice(0, 6);
  }, [categories, items]);

  const locationChartData = useMemo(() => {
    const counts = new Map<string, { name: string; fullName: string; titulos: number; exemplares: number }>();
    for (const loc of locations) {
      counts.set(loc.id, {
        name: loc.name.length > 16 ? `${loc.name.slice(0, 14)}…` : loc.name,
        fullName: loc.name,
        titulos: 0,
        exemplares: 0,
      });
    }
    for (const item of items) {
      const target = counts.get(item.locationId);
      if (target) {
        target.titulos += 1;
        target.exemplares += item.quantity || 0;
      }
    }
    return Array.from(counts.values())
      .sort((a, b) => b.exemplares - a.exemplares || b.titulos - a.titulos)
      .slice(0, 6);
  }, [locations, items]);

  const tooltipStyle: React.CSSProperties = {
    backgroundColor: chartTheme.tooltipBg,
    border: `1px solid ${chartTheme.tooltipBorder}`,
    borderRadius: "10px",
    fontSize: "12px",
    color: chartTheme.tooltipText,
    boxShadow: "var(--ih-shadow-md)",
  };

  const loading = taxonomyLoading || itemsLoading;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-ih-xs">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Categorias
          </span>
          <span className="text-xl font-semibold text-ink mt-1 block">
            <AnimatedNumber value={categories.length} />
          </span>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-ih-xs">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Estantes
          </span>
          <span className="text-xl font-semibold text-ink mt-1 block">
            <AnimatedNumber value={locations.length} />
          </span>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-ih-xs">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Títulos mapeados
          </span>
          <span className="text-xl font-semibold text-ink mt-1 block">
            <AnimatedNumber value={items.length} />
          </span>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 py-3 shadow-ih-xs">
          <span className="text-[11px] font-medium text-ink-muted uppercase tracking-wider block">
            Exemplares alocados
          </span>
          <span className="text-xl font-semibold text-ink mt-1 block">
            <AnimatedNumber value={totalUnits} />
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <ChartCard
          title="Exemplares por categoria"
          subtitle="Distribuição de publicações por categoria"
          loading={loading}
          empty={categoryChartData.length === 0}
          heightClass="h-52"
          delayIndex={0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={categoryChartData}
              layout="vertical"
              margin={{ top: 4, right: 12, left: 6, bottom: 0 }}
            >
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
                contentStyle={tooltipStyle}
                cursor={{ fill: chartTheme.cursorFill }}
                formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Exemplares"]}
                labelFormatter={(_, props) => props[0]?.payload?.fullName || ""}
              />
              <Bar dataKey="exemplares" radius={[0, 6, 6, 0]} maxBarSize={22} fill={chartTheme.palette[0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Ocupação por estante"
          subtitle="Volume físico armazenado em cada localização"
          loading={loading}
          empty={locationChartData.length === 0}
          heightClass="h-52"
          delayIndex={1}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={locationChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={chartTheme.grid} />
              <XAxis
                dataKey="name"
                axisLine={false}
                tickLine={false}
                tick={{ fill: chartTheme.axisTick, fontSize: 11 }}
              />
              <YAxis axisLine={false} tickLine={false} tick={{ fill: chartTheme.axisTick, fontSize: 11 }} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: chartTheme.cursorFill }}
                formatter={(value) => [Number(value).toLocaleString("pt-BR"), "Exemplares"]}
                labelFormatter={(_, props) => props[0]?.payload?.fullName || ""}
              />
              <Bar dataKey="exemplares" radius={[6, 6, 0, 0]} maxBarSize={36}>
                {locationChartData.map((_, index) => (
                  <Cell
                    key={`tax-loc-${index}`}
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
