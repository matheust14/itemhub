import { Button } from "@/shared/components";

interface ItemsPaginationProps {
  page: number;
  hasPrevious: boolean;
  hasNext: boolean;
  loading: boolean;
  onPrevious: () => void;
  onNext: () => void;
}

export function ItemsPagination({
  page,
  hasPrevious,
  hasNext,
  loading,
  onPrevious,
  onNext,
}: ItemsPaginationProps) {
  return (
    <div className="flex items-center justify-between text-xs text-ink-secondary">
      <Button variant="outline" size="sm" disabled={!hasPrevious || loading} onClick={onPrevious}>
        Página anterior
      </Button>
      <span className="tabular-nums font-medium">Página {page}</span>
      <Button variant="outline" size="sm" disabled={!hasNext || loading} onClick={onNext}>
        Próxima página
      </Button>
    </div>
  );
}
