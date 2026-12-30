import React, { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { useTheme } from "@/contexts/ThemeContext.js";
import { KpiTile, SectionPanel, Skeleton } from "@/shared/components";
import {
  RefChartIcon,
  RefCubeIcon,
  RefFileIcon,
  RefLayersIcon,
} from "@/shared/components/refIcons";
import { SECTION_TONES } from "@/shared/theme/sectionTones";
import type { Category, Item, Location } from "@/shared/types";
import { designTokens } from "@/theme/tokens.js";

interface TaxonomyAnalyticsProps {
  categories: Category[];
  locations: Location[];
  items: Item[];
  itemsLoading: boolean;
  taxonomyLoading: boolean;
}

const ACCENT = SECTION_TONES.organization.accent;
const ACCENT_FILL = "#5B21B6";

export const TaxonomyAnalytics: React.FC<TaxonomyAnalyticsProps> = ({
  categories,
  locations,
  items,
  itemsLoading,
  taxonomyLoading,
}) => {
  const { resolvedTheme } = useTheme();
  const chartTheme = designTokens.charts[resolvedTheme];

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
    <div className="ih-page">
      <div className="ih-kpi-grid">
        <KpiTile
          label="Categorias"
          value={categories.length}
          icon={<RefLayersIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
        <KpiTile
          label="Estantes"
          value={locations.length}
          icon={<RefCubeIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
        <KpiTile
          label="Títulos"
          value={items.length}
          icon={<RefFileIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
        <KpiTile
          label="Exemplares"
          value={totalUnits.toLocaleString("pt-BR")}
          icon={<RefChartIcon size={20} strokeWidth={1.7} />}
          accent={ACCENT}
          fill={ACCENT_FILL}
        />
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <SectionPanel accent={ACCENT} title="Por categoria" className="min-w-0">
          {loading ? (
            <Skeleton className="h-52 w-full rounded-xl" />
          ) : categoryChartData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para exibir.</p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categoryChartData}
                  layout="vertical"
                  margin={{ top: 4, right: 12, left: 6, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chartTheme.grid} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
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
                  <Bar dataKey="exemplares" radius={[0, 6, 6, 0]} maxBarSize={22} fill={ACCENT} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionPanel>

        <SectionPanel accent={ACCENT} title="Por estante" className="min-w-0">
          <p className="mb-3 text-xs text-ink-muted">Volume físico armazenado em cada localização</p>
          {loading ? (
            <Skeleton className="h-52 w-full rounded-xl" />
          ) : locationChartData.length === 0 ? (
            <p className="py-8 text-center text-xs text-ink-muted">Sem dados para exibir.</p>
          ) : (
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={locationChartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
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
                  <Bar dataKey="exemplares" radius={[6, 6, 0, 0]} maxBarSize={36} fill={ACCENT} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </SectionPanel>
      </div>
    </div>
  );
};
