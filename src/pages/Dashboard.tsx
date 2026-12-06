import React, { useState, useEffect, useMemo } from "react";
import { Item, StockMovement } from "../services/api.js";
import { Card, Skeleton, MetricSquareCard } from "../components/UI.js";
import { Package, CheckCircle, AlertTriangle, XCircle, TrendingUp, Layers, ArrowUpRight, Tags, MapPin, History, FileText, RefreshCw } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import { getDashboardItemStats, subscribeRecentItems, subscribeRecentStockMovements } from "../services/items.js";
import { useTaxonomy } from "../contexts/TaxonomyContext.js";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell
} from 'recharts';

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

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const { categories, locations, loading: taxonomyLoading, error: taxonomyError, retry: retryTaxonomy } = useTaxonomy();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [metrics, setMetrics] = useState({
    totalItems: 0,
    disponivel: 0,
    estoqueBaixo: 0,
    indisponivel: 0,
    totalStockQuantity: 0
  });
  const [recentItems, setRecentItems] = useState<Item[]>([]);
  const [recentMovements, setRecentMovements] = useState<StockMovement[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    const pending = new Set(["stats", "movements", "items"]);
    const markReady = (key: string) => {
      pending.delete(key);
      if (pending.size === 0) setLoading(false);
    };
    const handleError = (key: string, error: Error) => {
      console.error(`Falha ao sincronizar ${key} no painel:`, error);
      setLoadError("Não foi possível sincronizar os dados do painel. Verifique a conexão e tente novamente.");
      markReady(key);
    };

    const updateStats = () => {
      getDashboardItemStats().then((stats) => {
        setMetrics({
          totalItems: stats.totalItems,
          disponivel: stats.available,
          estoqueBaixo: stats.lowStock,
          indisponivel: stats.unavailable,
          totalStockQuantity: stats.totalQuantity
        });
        markReady("stats");
      }).catch((error: unknown) => handleError(
        "estoque",
        error instanceof Error ? error : new Error("Falha ao carregar os totais.")
      ));
    };
    let statsTimer = 0;
    const scheduleStatsRefresh = () => {
      window.clearTimeout(statsTimer);
      statsTimer = window.setTimeout(updateStats, 300);
    };
    const unsubscribeItems = subscribeRecentItems((items) => {
      setRecentItems(items);
      const data = items.map(item => ({
        name: item.name.length > 12 ? item.name.substring(0, 10) + '...' : item.name,
        fullName: item.name,
        quantidade: item.quantity
      })).sort((a, b) => b.quantidade - a.quantidade).slice(0, 7);

      setChartData(data);
      markReady("items");
      scheduleStatsRefresh();
    }, (error) => handleError("publicações", error));
    const unsubscribeMovements = subscribeRecentStockMovements(
      setRecentMovements,
      (error) => handleError("movimentações", error)
    );
    return () => {
      window.clearTimeout(statsTimer);
      unsubscribeItems();
      unsubscribeMovements();
    };
  }, [refreshKey]);

  const handleCardClick = (status: string | 'TOTAL') => {
    navigate(status === "TOTAL" ? "/items" : `/items?status=${encodeURIComponent(status)}`);
  };

  const activity = useMemo(() => [
    ...recentItems.map((item) => ({
      id: `item-${item.id}`,
      itemId: item.id,
      itemName: item.name,
      userName: item.updatedByName || item.createdByName || "Usuário desconhecido",
      action: item.updatedAt && item.updatedAt !== item.createdAt ? "atualizou o item" : "cadastrou o item",
      createdAt: item.updatedAt || item.createdAt
    })),
    ...recentMovements.map((movement) => ({
      id: `movement-${movement.id}`,
      itemId: movement.itemId,
      itemName: movement.itemName || "item",
      userName: movement.userName || "Usuário desconhecido",
      action: movement.type === "ENTRADA" ? "registrou uma entrada" : movement.type === "SAIDA" ? "registrou uma saída" : "ajustou o estoque",
      createdAt: movement.createdAt
    }))
  ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 8), [recentItems, recentMovements]);

  const COLORS = ['#0066FF', '#00E0FF', '#34A853', '#FBBC05', '#EA4335', '#A855F7', '#EC4899'];
  const userName = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "Usuário";

  if (loadError || taxonomyError) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-red-300">{loadError || taxonomyError}</p>
        <button
          type="button"
          onClick={() => {
            retryTaxonomy();
            setRefreshKey((current) => current + 1);
          }}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary-500 px-4 py-2 text-sm font-semibold text-white"
        >
          <RefreshCw className="h-4 w-4" />
          Tentar novamente
        </button>
      </Card>
    );
  }

  const total = metrics.totalItems || 1;
  const pctDisponivel = Math.round((metrics.disponivel / total) * 100);
  const pctBaixo = Math.round((metrics.estoqueBaixo / total) * 100);
  const pctIndisponivel = Math.round((metrics.indisponivel / total) * 100);

  if (loading || taxonomyLoading) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-1">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <Skeleton className="aspect-square w-full rounded-2xl" />
          <Skeleton className="aspect-square w-full rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Skeleton className="h-56 lg:col-span-2 w-full rounded-2xl" />
          <Skeleton className="h-56 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Top Header Greeting */}
      <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
        <div>
          <h1 className="text-xl font-extrabold text-gray-100 flex items-center gap-2 tracking-tight">
            Olá, <span className="text-primary-500">{userName}</span>! 👋
          </h1>
          <p className="text-[11px] text-gray-400">Visão geral da literatura teocrática e dos insumos do Salão do Reino.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => setRefreshKey((current) => current + 1)} className="min-h-11 min-w-11 rounded-xl border border-dark-700 bg-dark-800 text-gray-300 hover:text-white" aria-label="Atualizar indicadores">
            <RefreshCw className="mx-auto h-4 w-4" />
          </button>
          <Link to="/items" className="min-h-11 px-3 py-1.5 bg-primary-500/10 hover:bg-primary-500/20 text-accent-blue border border-primary-500/30 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5">
            <span>Novo Lançamento</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* GRADE DE CARDS QUADRADOS PRINCIPAIS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {/* Card Quadrado 1: Total Publicações */}
        <MetricSquareCard
          title="Publicações"
          value={metrics.totalItems}
          badgeText="TOTAL"
          badgeVariant="primary"
          icon={<Package className="w-5 h-5" />}
          subtitle="Títulos no acervo"
          progressPercent={100}
          onClick={() => handleCardClick('TOTAL')}
          trendText="100% catalogados"
          footerActionText="Acervo &rarr;"
        />

        {/* Card Quadrado 2: Disponíveis */}
        <MetricSquareCard
          title="Disponíveis"
          value={metrics.disponivel}
          badgeText="OK"
          badgeVariant="success"
          icon={<CheckCircle className="w-5 h-5" />}
          subtitle="Saldo regular"
          progressPercent={pctDisponivel}
          onClick={() => handleCardClick('DISPONIVEL')}
          trendText={`${pctDisponivel}% do acervo`}
          footerActionText="Detalhes &rarr;"
        />

        {/* Card Quadrado 3: Estoque Baixo */}
        <MetricSquareCard
          title="Estoque Baixo"
          value={metrics.estoqueBaixo}
          badgeText="ALERTA"
          badgeVariant="warning"
          icon={<AlertTriangle className="w-5 h-5" />}
          subtitle="Abaixo do mínimo"
          progressPercent={pctBaixo}
          onClick={() => handleCardClick('ESTOQUE_BAIXO')}
          trendText={`${pctBaixo}% crítico`}
          footerActionText="Pedir &rarr;"
        />

        {/* Card Quadrado 4: Indisponíveis */}
        <MetricSquareCard
          title="Esgotados"
          value={metrics.indisponivel}
          badgeText="ZERADO"
          badgeVariant="danger"
          icon={<XCircle className="w-5 h-5" />}
          subtitle="Sem exemplares"
          progressPercent={pctIndisponivel}
          onClick={() => handleCardClick('INDISPONIVEL')}
          trendText={`${pctIndisponivel}% zerados`}
          footerActionText="Repor &rarr;"
        />

        {/* Card Quadrado 5: Volume de Exemplares */}
        <div className="col-span-2 sm:col-span-1">
          <MetricSquareCard
            title="Exemplares"
            value={metrics.totalStockQuantity}
            unit="un"
            badgeText="FÍSICO"
            badgeVariant="accent"
            icon={<Layers className="w-5 h-5" />}
            subtitle="Volume no salão"
            progressPercent={Math.min(100, Math.round((metrics.totalStockQuantity / 1000) * 100))}
            trendText="Total de cópias"
            footerActionText="Estantes &rarr;"
          />
        </div>
      </div>

      {/* SEÇÃO CENTRAL: Gráfico Compacto + Grade de Atalhos Modulares */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-stretch">
        {/* Gráfico de Barras Compacto */}
        <Card className="lg:col-span-2 flex flex-col justify-between p-4">
          <div>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-bold text-xs text-gray-200 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-accent-blue" />
                Estoque dos itens atualizados recentemente
              </h3>
              <span className="text-[9px] bg-dark-900 px-2 py-0.5 rounded-full text-gray-400 font-mono border border-dark-700">Ao Vivo</span>
            </div>

            <div className="w-full h-40 bg-dark-900/60 rounded-xl border border-dark-700/50 p-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#1E293B" />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 9 }}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748B', fontSize: 9 }}
                  />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#08111F', border: '1px solid #1E293B', borderRadius: '10px', fontSize: '11px' }}
                    itemStyle={{ color: '#00E0FF' }}
                    cursor={{ fill: 'rgba(255, 255, 255, 0.04)' }}
                    formatter={(value: any) => [value, 'Exemplares']}
                    labelFormatter={(_, props) => props[0]?.payload?.fullName || ''}
                  />
                  <Bar dataKey="quantidade" radius={[5, 5, 0, 0]}>
                    {chartData.map((_, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </Card>

        {/* Atalhos Rápidos da Aplicação em Cards Proporcionais */}
        <Card className="flex flex-col justify-between p-4 bg-dark-800/90">
          <h3 className="font-bold text-xs text-gray-200 mb-2 flex items-center gap-2">
            <Layers className="w-4 h-4 text-primary-500" />
            Acesso Rápido às Operações
          </h3>

          <div className="grid grid-cols-2 gap-2 my-auto">
            <Link to="/categories" className="p-2.5 bg-dark-900/60 hover:bg-dark-900 border border-dark-700 hover:border-primary-500/40 rounded-xl text-center group transition-all">
              <Tags className="w-4 h-4 text-primary-400 mx-auto mb-1 group-hover:scale-110 transition-transform" />
              <span className="text-[10px] font-bold text-gray-300 block">{categories.length} Categorias</span>
            </Link>

            <Link to="/locations" className="p-2.5 bg-dark-900/60 hover:bg-dark-900 border border-dark-700 hover:border-accent-blue/40 rounded-xl text-center group transition-all">
              <MapPin className="w-4 h-4 text-accent-blue mx-auto mb-1 group-hover:scale-110 transition-transform" />
              <span className="text-[10px] font-bold text-gray-300 block">{locations.length} Estantes</span>
            </Link>

            <Link to="/movements" className="p-2.5 bg-dark-900/60 hover:bg-dark-900 border border-dark-700 hover:border-green-500/40 rounded-xl text-center group transition-all">
              <History className="w-4 h-4 text-green-400 mx-auto mb-1 group-hover:scale-110 transition-transform" />
              <span className="text-[10px] font-bold text-gray-300 block">Movimentações</span>
            </Link>

            <Link to="/reports" className="p-2.5 bg-dark-900/60 hover:bg-dark-900 border border-dark-700 hover:border-yellow-500/40 rounded-xl text-center group transition-all">
              <FileText className="w-4 h-4 text-yellow-400 mx-auto mb-1 group-hover:scale-110 transition-transform" />
              <span className="text-[10px] font-bold text-gray-300 block">Relatórios PDF</span>
            </Link>
          </div>
        </Card>
      </div>

      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold text-xs text-gray-200">Atividade recente</h3>
          <Link to="/movements" className="text-[10px] text-primary-500 hover:underline font-semibold">Ver movimentações &rarr;</Link>
        </div>
        <div className="space-y-2">
          {activity.length === 0 ? (
            <p className="p-4 text-center text-xs italic text-gray-500">Nenhuma atividade registrada.</p>
          ) : activity.map((entry) => (
            <div key={entry.id} className="flex items-center justify-between gap-3 rounded-xl border border-dark-700/60 bg-dark-900/40 p-3">
              <div className="min-w-0">
                <p className="truncate text-xs text-gray-200">
                  <span className="font-semibold">{entry.userName}</span> {entry.action} em{" "}
                  <Link to={`/items/${entry.itemId}`} className="font-semibold text-primary-400 hover:underline">{entry.itemName}</Link>
                </p>
                <time dateTime={entry.createdAt} title={new Date(entry.createdAt).toLocaleString("pt-BR")} className="text-[10px] text-gray-500">
                  {formatRelativeTime(entry.createdAt)}
                </time>
              </div>
              <History className="h-4 w-4 shrink-0 text-accent-blue" />
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
