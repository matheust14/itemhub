import React from "react";

import { Input, Modal, Select, Textarea } from "@/shared/components";
import type { Category, Location } from "@/shared/types";

export interface ItemFormValues {
  id: string;
  name: string;
  code: string;
  description: string;
  categoryId: string;
  locationId: string;
  quantity: number;
  minQuantity: number;
  unit: string;
  supplier: string;
}

interface ItemFormModalProps {
  isOpen: boolean;
  isSaving: boolean;
  title: string;
  form: ItemFormValues;
  errors: Record<string, string>;
  categories: Category[];
  locations: Location[];
  onClose: () => void;
  onSave: () => void;
  onChange: (updates: Partial<ItemFormValues>) => void;
}

export const ItemFormModal: React.FC<ItemFormModalProps> = ({
  isOpen,
  isSaving,
  title,
  form,
  errors,
  categories,
  locations,
  onClose,
  onSave,
  onChange,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={title}
    onConfirm={onSave}
    confirmText="Salvar publicação"
    isLoading={isSaving}
  >
    <div className="space-y-5">
      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Identificação</h4>
        <Input
          label="Título da publicação *"
          value={form.name}
          onChange={(event) => onChange({ name: event.target.value })}
          placeholder="Ex: O que a Bíblia ensina?"
          error={errors.name}
        />
        <Input
          label="Símbolo / Código *"
          value={form.code}
          onChange={(event) => onChange({ code: event.target.value })}
          placeholder="Ex: bh"
          error={errors.code}
        />
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Classificação</h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Select
            label="Categoria *"
            value={form.categoryId}
            onChange={(event) => onChange({ categoryId: event.target.value })}
            error={errors.categoryId}
          >
            {categories.length === 0 ? (
              <option value="">Nenhuma categoria cadastrada</option>
            ) : (
              categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))
            )}
          </Select>

          <Select
            label="Estante / Localização *"
            value={form.locationId}
            onChange={(event) => onChange({ locationId: event.target.value })}
            error={errors.locationId}
          >
            {locations.length === 0 ? (
              <option value="">Nenhuma estante cadastrada</option>
            ) : (
              locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                </option>
              ))
            )}
          </Select>
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Estoque</h4>
        <div className="grid grid-cols-3 gap-3">
          <Input
            label="Quantidade em estoque *"
            type="number"
            inputMode="numeric"
            enterKeyHint="next"
            autoComplete="off"
            value={form.quantity}
            onChange={(event) => onChange({ quantity: Math.max(0, parseInt(event.target.value, 10) || 0) })}
            error={errors.quantity}
          />
          <Input
            label="Alerta mínimo *"
            type="number"
            inputMode="numeric"
            enterKeyHint="next"
            autoComplete="off"
            value={form.minQuantity}
            onChange={(event) =>
              onChange({ minQuantity: Math.max(0, parseInt(event.target.value, 10) || 0) })
            }
            error={errors.minQuantity}
          />
          <Input
            label="Unidade"
            value={form.unit}
            onChange={(event) => onChange({ unit: event.target.value })}
            placeholder="exemplares"
          />
        </div>
      </section>

      <section className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">Detalhes</h4>
        <Input
          label="Origem / Fornecedor"
          value={form.supplier}
          onChange={(event) => onChange({ supplier: event.target.value })}
          placeholder="Ex: Betel"
        />

        <Textarea
          label="Observações / Idioma"
          rows={2}
          value={form.description}
          onChange={(event) => onChange({ description: event.target.value })}
          placeholder="Idiomas ou detalhes específicos..."
        />
      </section>
    </div>
  </Modal>
);
