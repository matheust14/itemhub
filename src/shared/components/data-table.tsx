import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import React, { useMemo, useState } from "react";

import { Button } from "./forms.js";
import { Skeleton } from "./metadata.js";

export interface DataTableColumn<T> {
  key: string;
  header: React.ReactNode;
  /** Conteúdo da célula. Default: `row[key]`. */
  render?: (row: T) => React.ReactNode;
  /** Valor usado para ordenação. Default: `row[key]`. */
  sortValue?: (row: T) => string | number | null | undefined;
  sortable?: boolean;
  numeric?: boolean;
  className?: string;
  headerClassName?: string;
}

type SortDirection = "asc" | "desc";

interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  loading?: boolean;
  loadingRows?: number;
  /** Conteúdo exibido quando não há linhas (respeita filtros aplicados). */
  empty?: React.ReactNode;
  /** Linhas por página. `0` desativa a paginação. */
  pageSize?: number;
  initialSort?: { key: string; direction: SortDirection };
  onRowClick?: (row: T) => void;
  /** Altura máxima do corpo com rolagem e cabeçalho fixo (ex.: "70vh"). */
  maxHeight?: string;
  caption?: string;
  className?: string;
}

function compareValues(a: string | number | null | undefined, b: string | number | null | undefined): number {
  if (a === null || a === undefined) return b === null || b === undefined ? 0 : 1;
  if (b === null || b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "pt-BR", { numeric: true, sensitivity: "base" });
}

/**
 * Tabela de dados padronizada: cabeçalho fixo, hover suave, zebra sutil,
 * ordenação por coluna e paginação integradas.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  loadingRows = 6,
  empty,
  pageSize = 0,
  initialSort,
  onRowClick,
  maxHeight,
  caption,
  className = "",
}: DataTableProps<T>) {
  const [sort, setSort] = useState<{ key: string; direction: SortDirection } | null>(
    initialSort ?? null
  );
  const [page, setPage] = useState(0);

  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((entry) => entry.key === sort.key);
    if (!column) return rows;
    const sortValue = (row: T): string | number | null | undefined =>
      column.sortValue
        ? column.sortValue(row)
        : ((row as Record<string, unknown>)[column.key] as string | number | null | undefined);
    const direction = sort.direction === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => compareValues(sortValue(a), sortValue(b)) * direction);
  }, [columns, rows, sort]);

  const paginated = useMemo(() => {
    if (pageSize <= 0) return { pageRows: sortedRows, totalPages: 1, pageCount: sortedRows.length };
    const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
    const safePage = Math.min(page, totalPages - 1);
    return {
      pageRows: sortedRows.slice(safePage * pageSize, safePage * pageSize + pageSize),
      totalPages,
      pageCount: sortedRows.length,
    };
  }, [page, pageSize, sortedRows]);

  const handleSort = (column: DataTableColumn<T>) => {
    if (!column.sortable) return;
    setSort((current) =>
      current?.key === column.key
        ? { key: column.key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key: column.key, direction: "asc" }
    );
    setPage(0);
  };

  const showPagination = pageSize > 0 && paginated.pageCount > pageSize;

  return (
    <div className={`overflow-hidden rounded-xl border border-line bg-surface shadow-ih-xs ${className}`}>
      <div className="overflow-auto" style={maxHeight ? { maxHeight } : undefined}>
        <table className="w-full border-collapse text-left text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead className="sticky top-0 z-10">
            <tr className="bg-surface-muted/80 backdrop-blur-sm border-b border-line">
              {columns.map((column) => {
                const isSorted = sort?.key === column.key;
                const SortIcon = isSorted
                  ? sort?.direction === "asc"
                    ? ArrowUp
                    : ArrowDown
                  : ArrowUpDown;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={
                      isSorted ? (sort?.direction === "asc" ? "ascending" : "descending") : undefined
                    }
                    className={`px-4 py-3 text-[11px] font-medium uppercase tracking-wider text-ink-muted whitespace-nowrap ${
                      column.numeric ? "text-right" : "text-left"
                    } ${column.sortable ? "cursor-pointer select-none hover:text-ink motion-fast" : ""} ${
                      column.headerClassName ?? ""
                    }`}
                    onClick={() => handleSort(column)}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      {column.header}
                      {column.sortable && (
                        <SortIcon
                          className={`h-3.5 w-3.5 ${isSorted ? "text-primary-text" : "text-ink-muted/60"}`}
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-line/70">
            {loading
              ? Array.from({ length: loadingRows }, (_, rowIndex) => (
                  <tr key={`skeleton-${rowIndex}`}>
                    {columns.map((column) => (
                      <td key={column.key} className="px-4 py-3.5">
                        <Skeleton className="h-4 w-3/4" />
                      </td>
                    ))}
                  </tr>
                ))
              : paginated.pageRows.length === 0
                ? (
                  <tr>
                    <td colSpan={columns.length} className="px-4 py-10 text-center">
                      {empty ?? <span className="text-sm text-ink-muted">Nenhum registro encontrado.</span>}
                    </td>
                  </tr>
                )
                : paginated.pageRows.map((row, index) => (
                    <tr
                      key={rowKey(row)}
                      onClick={onRowClick ? () => onRowClick(row) : undefined}
                      className={`motion-fast ${index % 2 === 1 ? "bg-surface-muted/40" : ""} ${
                        onRowClick ? "cursor-pointer hover:bg-primary/5" : "hover:bg-surface-muted/60"
                      }`}
                    >
                      {columns.map((column) => (
                        <td
                          key={column.key}
                          className={`px-4 py-3 text-ink-secondary ${
                            column.numeric ? "text-right tabular-nums" : ""
                          } ${column.className ?? ""}`}
                        >
                          {column.render
                            ? column.render(row)
                            : String(
                                (row as Record<string, unknown>)[column.key] ?? ""
                              )}
                        </td>
                      ))}
                    </tr>
                  ))}
          </tbody>
        </table>
      </div>

      {showPagination && (
        <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
          <span className="text-xs text-ink-muted tabular-nums">
            Página {Math.min(page, paginated.totalPages - 1) + 1} de {paginated.totalPages} ·{" "}
            {paginated.pageCount.toLocaleString("pt-BR")} registros
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="xs"
              disabled={page <= 0 || loading}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
            >
              Anterior
            </Button>
            <Button
              variant="secondary"
              size="xs"
              disabled={page >= paginated.totalPages - 1 || loading}
              onClick={() => setPage((current) => current + 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
