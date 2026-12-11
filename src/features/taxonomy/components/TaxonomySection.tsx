import { Plus, SearchX } from "lucide-react";
import type { FormEvent } from "react";

import { Button, Card, EmptyState, Input } from "@/shared/components";
import type { Category, Location } from "@/shared/types";

import { TaxonomyCard, type TaxonomyRecordStats } from "./TaxonomyCard.js";
import { TAXONOMY_KINDS, type TaxonomyKindId } from "./taxonomyConfig.js";

export interface TaxonomySectionActions {
  isAdding: boolean;
  newValue: string;
  onNewValueChange: (value: string) => void;
  onStartAdd: () => void;
  onCancelAdd: () => void;
  onSubmitAdd: (event: FormEvent) => void;
  saving: boolean;
  editing: { id: string; name: string } | null;
  onEditingNameChange: (value: string) => void;
  onStartEdit: (record: Category | Location) => void;
  onSaveEdit: (id: string, name: string) => void;
  onCancelEdit: () => void | Promise<void>;
  onDelete: (id: string, name: string) => void;
}

interface TaxonomySectionProps {
  kind: TaxonomyKindId;
  /** Registros já filtrados/ordenados a exibir. */
  records: Array<Category | Location>;
  /** Total de registros do tipo, antes do filtro de busca. */
  totalCount: number;
  searchTerm: string;
  stats: Map<string, TaxonomyRecordStats>;
  statsLoading: boolean;
  canManage: boolean;
  actions: TaxonomySectionActions;
  onViewItems: (kind: TaxonomyKindId, id: string) => void;
}

export function TaxonomySection({
  kind,
  records,
  totalCount,
  searchTerm,
  stats,
  statsLoading,
  canManage,
  actions,
  onViewItems,
}: TaxonomySectionProps) {
  const config = TAXONOMY_KINDS[kind];
  const Icon = config.icon;
  const { editing } = actions;

  return (
    <section aria-label={config.label} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${config.accentBg} ${config.accentText}`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-bold text-ink">{config.label}</h2>
            <p className="text-xs text-ink-secondary">
              {records.length} de {totalCount} {totalCount === 1 ? config.singular : config.plural}
            </p>
          </div>
        </div>

        {canManage && !actions.isAdding && (
          <Button type="button" variant="outline" size="sm" onClick={actions.onStartAdd} className="shrink-0">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nova {config.singular}
          </Button>
        )}
      </div>

      {canManage && actions.isAdding && (
        <Card className="p-3">
          <form onSubmit={actions.onSubmitAdd} className="flex gap-2">
            <Input
              autoFocus
              placeholder={`Nome da nova ${config.singular}...`}
              aria-label={`Nome da nova ${config.singular}`}
              value={actions.newValue}
              onChange={(event) => actions.onNewValueChange(event.target.value)}
              disabled={actions.saving}
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              className="shrink-0 px-4"
              isLoading={actions.saving}
              disabled={actions.saving || !actions.newValue.trim()}
            >
              Adicionar
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="md"
              className="shrink-0"
              onClick={actions.onCancelAdd}
              disabled={actions.saving}
            >
              Cancelar
            </Button>
          </form>
        </Card>
      )}

      {totalCount === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon={<Icon className="h-5 w-5" />}
            title={`Nenhuma ${config.singular} cadastrada`}
            description={
              canManage ? `Cadastre a primeira ${config.singular} usando o botão acima.` : undefined
            }
          />
        </Card>
      ) : records.length === 0 ? (
        <Card className="p-4">
          <EmptyState
            icon={<SearchX className="h-5 w-5" />}
            title="Nenhum resultado para a busca"
            description={`Nada encontrado para “${searchTerm}”. Tente outro termo.`}
          />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
          {records.map((record) => {
            const recordStats = stats.get(record.id);
            const isEditing = editing?.id === record.id;
            const editingName = editing && editing.id === record.id ? editing.name : record.name;
            return (
              <TaxonomyCard
                key={record.id}
                kind={kind}
                record={record}
                stats={recordStats}
                statsLoading={statsLoading}
                canManage={canManage}
                busy={actions.saving}
                isEditing={isEditing}
                editName={editingName}
                onEditNameChange={actions.onEditingNameChange}
                onStartEdit={() => actions.onStartEdit(record)}
                onSaveEdit={() => actions.onSaveEdit(record.id, editingName)}
                onCancelEdit={actions.onCancelEdit}
                onDelete={() => actions.onDelete(record.id, record.name)}
                onViewItems={() => onViewItems(kind, record.id)}
              />
            );
          })}
        </div>
      )}
    </section>
  );
}
