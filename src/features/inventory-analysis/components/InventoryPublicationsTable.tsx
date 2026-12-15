import { BookOpen } from "lucide-react";
import React, { useMemo, useState } from "react";

import { SectionCardHeader } from "@/shared/components";

import type { PublicationSituation, StockPublication } from "../types.js";

const situationLabel: Record<PublicationSituation, string> = {
  ESGOTADA: "Esgotada",
  ALERTA: "Alerta",
  NORMAL: "Normal",
  INATIVA: "Inativa",
};

const situationStyle: Record<PublicationSituation, string> = {
  ESGOTADA: "bg-red-500/10 text-red-700 dark:text-red-300",
  ALERTA: "bg-amber-500/10 text-amber-700 dark:text-amber-300",
  NORMAL: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  INATIVA: "bg-slate-500/10 text-slate-600 dark:text-slate-300",
};

interface InventoryPublicationsTableProps {
  publications: StockPublication[];
}

export const InventoryPublicationsTable: React.FC<InventoryPublicationsTableProps> = ({ publications }) => {
  const [query, setQuery] = useState("");
  const [situation, setSituation] = useState("TODAS");
  const [category, setCategory] = useState("TODAS");
  const [sort, setSort] = useState("criticality");
  const categories = useMemo(
    () =>
      [...new Set(publications.map((publication) => publication.categoria))].sort((a, b) =>
        a.localeCompare(b)
      ),
    [publications]
  );
  const filtered = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase("pt-BR");
    const result = publications.filter((publication) => {
      const matchesQuery =
        !needle ||
        [publication.publicacao, publication.codigo, publication.categoria].some((value) =>
          value.toLocaleLowerCase("pt-BR").includes(needle)
        );
      return (
        matchesQuery &&
        (situation === "TODAS" || publication.situacao === situation) &&
        (category === "TODAS" || publication.categoria === category)
      );
    });
    result.sort((a, b) => {
      if (sort === "name") return a.publicacao.localeCompare(b.publicacao, "pt-BR");
      if (sort === "quantity") return a.quantidadeDisponivel - b.quantidadeDisponivel;
      if (sort === "movement") {
        return (a.ultimaMovimentacao || "").localeCompare(b.ultimaMovimentacao || "");
      }
      return (
        (a.razaoDisponivelMinimo ?? Number.POSITIVE_INFINITY) -
        (b.razaoDisponivelMinimo ?? Number.POSITIVE_INFINITY)
      );
    });
    return result;
  }, [category, publications, query, situation, sort]);

  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-surface">
      <SectionCardHeader
        icon={BookOpen}
        title="Publicações cadastradas"
        description={`${filtered.length} de ${publications.length} publicações`}
      />
      <div className="space-y-4 p-4">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <label className="sr-only" htmlFor="inventory-search">
            Buscar publicação
          </label>
          <input
            id="inventory-search"
            className="min-h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar título, código ou categoria"
          />
          <label className="sr-only" htmlFor="inventory-situation">
            Filtrar por situação
          </label>
          <select
            id="inventory-situation"
            className="min-h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            value={situation}
            onChange={(event) => setSituation(event.target.value)}
          >
            <option value="TODAS">Todas as situações</option>
            {Object.entries(situationLabel).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="inventory-category">
            Filtrar por categoria
          </label>
          <select
            id="inventory-category"
            className="min-h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            <option value="TODAS">Todas as categorias</option>
            {categories.map((entry) => (
              <option key={entry} value={entry}>
                {entry}
              </option>
            ))}
          </select>
          <label className="sr-only" htmlFor="inventory-sort">
            Ordenar publicações
          </label>
          <select
            id="inventory-sort"
            className="min-h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
            value={sort}
            onChange={(event) => setSort(event.target.value)}
          >
            <option value="criticality">Mais críticas primeiro</option>
            <option value="name">Título (A–Z)</option>
            <option value="quantity">Menor quantidade disponível</option>
            <option value="movement">Movimentação mais antiga</option>
          </select>
        </div>
        {publications.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-muted">
            Nenhuma publicação cadastrada para analisar.
          </p>
        ) : filtered.length === 0 ? (
          <p className="p-6 text-center text-sm text-ink-muted">
            Nenhuma publicação corresponde aos filtros.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-surface-muted text-xs uppercase text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3">
                    Publicação
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Categoria
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Disponíveis
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Mínimo
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Situação
                  </th>
                  <th scope="col" className="px-4 py-3">
                    Última movimentação
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filtered.map((publication) => (
                  <tr key={publication.id} className="text-ink">
                    <td className="px-4 py-3">
                      <p className="font-medium">{publication.publicacao || "Sem título"}</p>
                      <p className="text-xs text-ink-muted">{publication.codigo || "Sem código"}</p>
                    </td>
                    <td className="px-4 py-3">{publication.categoria}</td>
                    <td className="px-4 py-3 font-semibold">
                      {publication.quantidadeDisponivel} {publication.unidade}
                    </td>
                    <td className="px-4 py-3">
                      {publication.estoqueMinimo} {publication.unidade}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${situationStyle[publication.situacao]}`}
                      >
                        {situationLabel[publication.situacao]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-muted">
                      {publication.ultimaMovimentacao
                        ? new Date(publication.ultimaMovimentacao).toLocaleDateString("pt-BR")
                        : publication.semMovimentacao90Dias
                          ? "Há 90+ dias"
                          : "Sem registro"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
