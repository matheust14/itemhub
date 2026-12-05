import React, { useState, useEffect } from "react";
import { coreStore, Item, StockMovement } from "../services/api.js";
import { Card, Badge, Modal, Skeleton, MetricSquareCard, Attribution } from "../components/UI.js";
import { Package, CheckCircle, AlertTriangle, XCircle, TrendingUp, Layers, ArrowUpRight, Tags, MapPin, History, FileText, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../hooks/useAuth.js";
import { subscribeAllItems, subscribeRecentStockMovements } from "../services/items.js";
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

export const Dashboard: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [allItems, setAllItems] = useState<Item[]>([]);
  const [metrics, setMetrics] = useState({
    totalItems: 0,
    disponivel: 0,
    estoqueBaixo: 0,
    indisponivel: 0,
    totalStockQuantity: 0,
    totalCategories: 0,
    totalLocations: 0
  });
  const [recentItems, setRecentItems] = useState<Item[]>([]);
  const [recentMovements, setRecentMovements] = useState<StockMovement[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);

  // Modal de Detalhes
  const [isDetailModalOpen, setIsModalOpen] = useState(false);
  const [modalTitle, setModalTitle] = useState("");
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    const pending = new Set(["items", "movements", "categories", "locations"]);
    const markReady = (key: string) => {
      pending.delete(key);
      if (pending.size === 0) setLoading(false);
    };
    const handleError = (key: string, error: Error) => {
      console.error(`Falha ao sincronizar ${key} no painel:`, error);
      setLoadError("Não foi possível sincronizar os dados do painel. Verifique a conexão e tente novamente.");
      markReady(key);
    };

    const unsubscribeItems = subscribeAllItems((items) => {
      setAllItems(items);
      const totalItems = items.length;
      const disponivel = items.filter(i => i.status === "DISPONIVEL").length;
      const estoqueBaixo = items.filter(i => i.status === "ESTOQUE_BAIXO").length;
      const indisponivel = items.filter(i => i.status === "INDISPONIVEL").length;
      const totalStockQuantity = items.reduce((sum, item) => sum + item.quantity, 0);

      setMetrics((current) => ({
        ...current,
        totalItems,
        disponivel,
        estoqueBaixo,
        indisponivel,
        totalStockQuantity
      }));
      setRecentItems(items.slice(0, 4));

      const data = items.map(item => ({
        name: item.name.length > 12 ? item.name.substring(0, 10) + '...' : item.name,
        fullName: item.name,
        quantidade: item.quantity
      })).sort((a, b) => b.quantidade - a.quantidade).slice(0, 7);

      setChartData(data);
      markReady("items");
    }, (error) => handleError("publicações", error));
    const unsubscribeMovements = subscribeRecentStockMovements(
      setRecentMovements,
      (error) => handleError("movimentações", error)
    );
    const unsubscribeCategories = coreStore.subscribeTaxonomyCount(
      "categories",
      (count) => {
        setMetrics((current) => ({ ...current, totalCategories: count }));
        markReady("categories");
      },
      (error) => handleError("categorias", error)
    );
    const unsubscribeLocations = coreStore.subscribeTaxonomyCount(
      "locations",
      (count) => {
        setMetrics((current) => ({ ...current, totalLocations: count }));
        markReady("locations");
      },
      (error) => handleError("estantes", error)
    );
    return () => {
      unsubscribeItems();
      unsubscribeMovements();
      unsubscribeCategories();
      unsubscribeLocations();
    };
  }, [refreshKey]);

  const handleCardClick = (status: string | 'TOTAL') => {
    let filtered: Item[] = [];
    let title = "";

    if (status === 'TOTAL') {
      filtered = allItems;
      title = "Todas as Publicações Cadastradas";
    } else {
      filtered = allItems.filter(i => i.status === status);
      title = status === 'DISPONIVEL' ? "Publicações Disponíveis" :
              status === 'ESTOQUE_BAIXO' ? "Publicações com Estoque Baixo" :
              "Publicações Indisponíveis";
    }

    setFilteredItems(filtered);
    setModalTitle(title);
    setIsModalOpen(true);
  };

  const COLORS = ['#0066FF', '#00E0FF', '#34A853', '#FBBC05', '#EA4335', '#A855F7', '#EC4899'];
  const userName = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "Usuário";

  if (loadError) {
    return (
      <Card className="p-6 text-center">
        <p className="text-sm text-red-300">{loadError}</p>
        <button
          type="button"
          onClick={() => setRefreshKey((current) => current + 1)}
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

  if (loading) {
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
          <Link to="/items" className="px-3 py-1.5 bg-primary-500/10 hover:bg-primary-500/20 text-accent-blue border border-primary-500/30 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5">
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
                Nível de Estoque por Publicação (Top 7)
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
              <span className="text-[10px] font-bold text-gray-300 block">{metrics.totalCategories} Categorias</span>
            </Link>

            <Link to="/locations" className="p-2.5 bg-dark-900/60 hover:bg-dark-900 border border-dark-700 hover:border-accent-blue/40 rounded-xl text-center group transition-all">
              <MapPin className="w-4 h-4 text-accent-blue mx-auto mb-1 group-hover:scale-110 transition-transform" />
              <span className="text-[10px] font-bold text-gray-300 block">{metrics.totalLocations} Estantes</span>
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

      {/* SEÇÃO INFERIOR COMPACTA: Publicações Recentes vs Últimos Lançamentos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Adicionados recentemente */}
        <Card className="p-4">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-xs text-gray-200">Publicações Recentes</h3>
            <Link to="/items" className="text-[10px] text-primary-500 hover:underline font-semibold">Ver tudo &rarr;</Link>
          </div>
          <div className="space-y-2">
            {recentItems.length === 0 ? (
              <p className="text-xs text-gray-500 p-4 text-center italic">Nenhuma publicação cadastrada.</p>
            ) : (
              recentItems.map(item => (
                <div key={item.id} className="flex justify-between items-center p-2.5 bg-dark-900/40 rounded-xl border border-dark-700/60 hover:border-dark-600 transition-colors">
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-semibold text-gray-200 block truncate">{item.name}</span>
                    <span className="text-[10px] text-gray-500 font-mono">{item.code} &bull; Qtd: {item.quantity} {item.unit}</span>
                    <Attribution
                      createdByName={item.createdByName}
                      createdAt={item.createdAt}
                      updatedByName={item.updatedByName}
                      updatedAt={item.updatedAt}
                    />
                  </div>
                  <Badge status={item.status} />
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Movimentações recentes */}
        <Card className="p-4">
          <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-xs text-gray-200">Últimas Saídas e Entradas</h3>
            <Link to="/movements" className="text-[10px] text-primary-500 hover:underline font-semibold">Ver tudo &rarr;</Link>
          </div>
          <div className="space-y-2">
            {recentMovements.length === 0 ? (
              <p className="text-xs text-gray-500 p-4 text-center italic">Nenhum lançamento registrado.</p>
            ) : (
              recentMovements.map(mov => (
                <div key={mov.id} className="flex justify-between items-center p-2.5 bg-dark-900/40 rounded-xl border border-dark-700/60">
                  <div className="min-w-0 pr-2">
                    <span className="text-xs font-semibold text-gray-200 block truncate">{mov.itemName}</span>
                    <span className="text-[10px] text-gray-500 block truncate">Motivo: {mov.reason}</span>
                    <span className="text-[10px] text-gray-500 block truncate">
                      Por {mov.userName || "Usuário desconhecido"} · {new Date(mov.createdAt).toLocaleString("pt-BR")}
                    </span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className={`text-xs font-bold block font-mono ${mov.type === 'ENTRADA' ? 'text-green-400' : mov.type === 'SAIDA' ? 'text-red-400' : 'text-yellow-400'}`}>
                      {mov.type === 'ENTRADA' ? '+' : mov.type === 'SAIDA' ? '-' : ''}{mov.quantity}
                    </span>
                    <span className="text-[9px] text-gray-500 font-mono uppercase">{mov.type}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      {/* Modal de Detalhes do Card Selecionado */}
      <Modal
        isOpen={isDetailModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={modalTitle}
      >
        <div className="space-y-2 max-h-80 overflow-y-auto pr-1 custom-scrollbar">
          {filteredItems.length === 0 ? (
            <p className="text-center text-gray-500 py-6 italic">Nenhuma publicação cadastrada nesta categoria.</p>
          ) : (
            filteredItems.map(item => (
              <div key={item.id} className="flex justify-between items-center p-3 bg-dark-900/50 rounded-xl border border-dark-700/80">
                <div>
                  <p className="font-semibold text-gray-100">{item.name}</p>
                  <p className="text-[10px] text-gray-500 font-mono">{item.code}</p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-primary-500">{item.quantity} {item.unit}</p>
                  <Badge status={item.status} />
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
};
