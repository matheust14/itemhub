import { PackagePlus, PencilLine, RefreshCw } from "lucide-react";
import React from "react";

import {
  Button,
  FieldRow,
  FormSection,
  Input,
  Modal,
  NumberStepper,
  Select,
  Textarea,
} from "@/shared/components";
import type { Category, Location } from "@/shared/types";

import { generateNewItemCode } from "../utils/itemsPageSettings.js";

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

const UNIT_SUGGESTIONS = [
  "exemplar",
  "exemplares",
  "caixa",
  "caixas",
  "pacote",
  "pacotes",
  "unidade",
  "unidades",
  "kg",
  "litro",
];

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
}) => {
  const isEditing = Boolean(form.id);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      description={
        isEditing
          ? "Revise os dados desta publicação antes de salvar."
          : "Preencha os dados para adicionar ao estoque."
      }
      icon={isEditing ? PencilLine : PackagePlus}
      tone={isEditing ? "warning" : "primary"}
      onConfirm={onSave}
      confirmText="Salvar publicação"
      isLoading={isSaving}
    >
      <div className="space-y-4">
        <FormSection title="Identificação">
          <Input
            label="Título da publicação"
            required
            value={form.name}
            onChange={(event) => onChange({ name: event.target.value })}
            placeholder="Ex: O que a Bíblia ensina?"
            error={errors.name}
          />
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <Input
                label="Símbolo / Código"
                required
                value={form.code}
                onChange={(event) => onChange({ code: event.target.value })}
                placeholder="Ex: bh"
                error={errors.code}
                className="font-mono"
              />
            </div>
            <Button
              type="button"
              variant="secondary"
              size="lg"
              className="mt-6 shrink-0"
              onClick={() => onChange({ code: generateNewItemCode() })}
              disabled={isSaving}
              title="Gerar novo código"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Gerar
            </Button>
          </div>
        </FormSection>

        <FormSection title="Classificação">
          <FieldRow columns={2}>
            <Select
              label="Categoria"
              required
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
              label="Estante / Localização"
              required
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
          </FieldRow>
        </FormSection>

        <FormSection title="Estoque">
          <FieldRow columns={2}>
            <NumberStepper
              label="Quantidade"
              required
              min={0}
              max={1_000_000_000}
              enterKeyHint="next"
              value={form.quantity}
              onChange={(quantity) => onChange({ quantity: Math.max(0, quantity) })}
              error={errors.quantity}
            />
            <NumberStepper
              label="Mínimo"
              required
              min={0}
              max={1_000_000_000}
              enterKeyHint="next"
              value={form.minQuantity}
              onChange={(minQuantity) => onChange({ minQuantity: Math.max(0, minQuantity) })}
              error={errors.minQuantity}
            />
          </FieldRow>
          <Input
            label="Unidade"
            value={form.unit}
            onChange={(event) => onChange({ unit: event.target.value })}
            placeholder="exemplares"
            list="itemhub-unit-suggestions"
            autoComplete="off"
          />
          <datalist id="itemhub-unit-suggestions">
            {UNIT_SUGGESTIONS.map((unit) => (
              <option key={unit} value={unit} />
            ))}
          </datalist>
        </FormSection>

        <FormSection title="Detalhes">
          <Input
            label="Origem / Fornecedor"
            value={form.supplier}
            onChange={(event) => onChange({ supplier: event.target.value })}
            placeholder="Ex: Betel"
            autoComplete="off"
          />

          <Textarea
            label="Observações / Idioma"
            rows={2}
            value={form.description}
            onChange={(event) => onChange({ description: event.target.value })}
            placeholder="Idiomas ou detalhes específicos..."
          />
        </FormSection>
      </div>
    </Modal>
  );
};
