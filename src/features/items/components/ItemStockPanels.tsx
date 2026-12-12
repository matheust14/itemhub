import { ArrowRight, Calculator, History, Layers, TrendingDown, TrendingUp } from "lucide-react";
import { Link } from "react-router-dom";

import {
  Button,
  Card,
  EmptyState,
  IconBadge,
  Input,
  Modal,
  NumberStepper,
  UserByline,
} from "@/shared/components";
import type { StockMovement } from "@/shared/types";

export function ItemStockActions({
  canEdit,
  currentQty,
  onOpenMovement,
}: {
  canEdit: boolean;
  currentQty: number;
  onOpenMovement: (type: StockMovement["type"], quantity?: number) => void;
}) {
  return (
    <Card className="flex flex-col justify-between space-y-6">
      <div>
        <h3 className="font-display font-semibold text-base text-ink mb-1.5 flex items-center gap-2">
          <IconBadge icon={Layers} tone="primary" size="sm" />
          Lançamento rápido
        </h3>
        <p className="text-xs text-ink-secondary leading-relaxed">
          Registre a retirada de publicações para carrinhos, balcões ou chegada de remessa.
        </p>
      </div>

      {canEdit ? (
        <div className="space-y-2.5">
          <Button variant="primary" size="lg" className="w-full" onClick={() => onOpenMovement("ENTRADA")}>
            <TrendingUp className="w-4 h-4" />
            Lançar entrada (+)
          </Button>
          <Button
            variant="outline"
            size="lg"
            className="w-full hover:border-danger/40 hover:text-danger"
            onClick={() => onOpenMovement("SAIDA", 1)}
          >
            <TrendingDown className="w-4 h-4 text-danger" />
            Lançar saída (−)
          </Button>
          <Button
            variant="secondary"
            size="lg"
            className="w-full"
            onClick={() => onOpenMovement("AJUSTE", currentQty)}
          >
            <Layers className="w-4 h-4 text-warning" />
            Ajustar quantidade
          </Button>
          <Link to="/calculator" className="block pt-2 border-t border-line">
            <Button variant="ghost" size="md" className="w-full">
              <Calculator className="w-4 h-4 text-accent" />
              Abrir calculadora auxiliar
            </Button>
          </Link>
        </div>
      ) : (
        <p className="text-xs text-ink-muted">Seu papel permite apenas consultar esta publicação.</p>
      )}
    </Card>
  );
}

export function ItemStockMovementHistory({
  movements,
  error,
  onRetry,
}: {
  movements: StockMovement[];
  error: string;
  onRetry: () => void;
}) {
  return (
    <Card>
      <h3 className="font-display text-base font-semibold text-ink mb-4 flex items-center gap-2">
        <IconBadge icon={History} tone="primary" size="sm" />
        Histórico de movimentações
      </h3>
      <div className="max-h-80 overflow-y-auto divide-y divide-line">
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-center text-xs text-danger"
          >
            <p>{error}</p>
            <Button size="sm" variant="secondary" className="mt-3" onClick={onRetry}>
              Tentar novamente
            </Button>
          </div>
        ) : movements.length === 0 ? (
          <EmptyState
            icon={History}
            title="Nenhuma movimentação registrada"
            description="As entradas, saídas e ajustes desta publicação aparecerão aqui."
          />
        ) : (
          movements.map((movement) => (
            <div key={movement.id} className="py-3.5 px-1 flex justify-between items-center gap-4 text-xs">
              <div className="min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`font-semibold px-2 py-0.5 rounded-full border text-[11px] ${
                      movement.type === "ENTRADA"
                        ? "bg-success/10 text-success border-success/20"
                        : movement.type === "SAIDA"
                          ? "bg-danger/10 text-danger border-danger/20"
                          : "bg-warning/10 text-warning border-warning/20"
                    }`}
                  >
                    {movement.type}
                  </span>
                  <span className="text-ink font-medium truncate">{movement.reason}</span>
                </div>
                <div className="text-ink-muted text-[11px]">
                  <UserByline userName={movement.userName} createdAt={movement.createdAt} />
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <span
                  className={`font-bold text-sm block ${
                    movement.type === "ENTRADA"
                      ? "text-success"
                      : movement.type === "SAIDA"
                        ? "text-danger"
                        : "text-warning"
                  }`}
                >
                  {movement.type === "ENTRADA" ? "+" : movement.type === "SAIDA" ? "−" : "→"}
                  {movement.quantity.toLocaleString("pt-BR")}
                </span>
                <span className="text-[11px] text-ink-muted">
                  Quantidade após a movimentação:{" "}
                  {movement.nextQuantity !== undefined ? movement.nextQuantity.toLocaleString("pt-BR") : "—"}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}

export function ItemStockMovementModal({
  isOpen,
  isSaving,
  type,
  quantity,
  reason,
  currentQty,
  projectQty,
  onClose,
  onConfirm,
  onTypeChange,
  onQuantityChange,
  onReasonChange,
}: {
  isOpen: boolean;
  isSaving: boolean;
  type: StockMovement["type"];
  quantity: number;
  reason: string;
  currentQty: number;
  projectQty: number;
  onClose: () => void;
  onConfirm: () => void;
  onTypeChange: (type: StockMovement["type"]) => void;
  onQuantityChange: (quantity: number) => void;
  onReasonChange: (reason: string) => void;
}) {
  const movementTone = type === "ENTRADA" ? "success" : type === "SAIDA" ? "danger" : "warning";
  const movementIcon = type === "ENTRADA" ? TrendingUp : type === "SAIDA" ? TrendingDown : Layers;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        type === "ENTRADA"
          ? "Registrar entrada (+)"
          : type === "SAIDA"
            ? "Registrar saída (−)"
            : "Ajustar quantidade"
      }
      description={`Estoque atual: ${currentQty.toLocaleString("pt-BR")} un`}
      icon={movementIcon}
      tone={movementTone}
      onConfirm={onConfirm}
      confirmText={
        type === "ENTRADA"
          ? "Confirmar lançamento"
          : type === "SAIDA"
            ? "Registrar saída"
            : "Confirmar ajuste"
      }
      confirmVariant={type === "ENTRADA" ? "success" : type === "AJUSTE" ? "primary" : "danger"}
      isLoading={isSaving}
    >
      <div className="space-y-4">
        <div className="flex gap-1.5 p-1 bg-surface-muted rounded-xl border border-line">
          <button
            type="button"
            className={`flex-1 py-2 rounded-lg text-xs font-semibold motion-fast ${
              type === "ENTRADA"
                ? "bg-success-solid text-white shadow-ih-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
            onClick={() => onTypeChange("ENTRADA")}
          >
            Entrada (+)
          </button>
          <button
            type="button"
            className={`flex-1 py-2 rounded-lg text-xs font-semibold motion-fast ${
              type === "SAIDA"
                ? "bg-danger-solid text-white shadow-ih-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
            onClick={() => onTypeChange("SAIDA")}
          >
            Saída (−)
          </button>
          <button
            type="button"
            className={`flex-1 py-2 rounded-lg text-xs font-semibold motion-fast ${
              type === "AJUSTE"
                ? "bg-warning-solid text-white shadow-ih-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
            onClick={() => onTypeChange("AJUSTE")}
          >
            Ajuste
          </button>
        </div>

        <NumberStepper
          label={type === "AJUSTE" ? "Quantidade após o ajuste" : "Quantidade de exemplares"}
          min={type === "AJUSTE" ? 0 : 1}
          max={1_000_000_000}
          value={quantity}
          onChange={(next) => onQuantityChange(Math.max(type === "AJUSTE" ? 0 : 1, next))}
        />

        <div className="p-3.5 bg-surface-muted/60 rounded-xl border border-line flex items-center justify-between text-xs">
          <div className="text-center">
            <span className="text-ink-muted text-[11px] block">Quantidade atual</span>
            <span className="font-semibold text-ink-secondary tabular-nums">
              {currentQty.toLocaleString("pt-BR")} un
            </span>
          </div>
          <ArrowRight className="w-4 h-4 text-primary-text shrink-0" />
          <div className="text-center">
            <span className="text-ink-muted text-[11px] block">Quantidade resultante</span>
            <span className={`font-bold tabular-nums ${projectQty <= 0 ? "text-danger" : "text-success"}`}>
              {projectQty.toLocaleString("pt-BR")} un
            </span>
          </div>
        </div>

        <Input
          label="Motivo / Justificativa"
          type="text"
          placeholder="Ex: Chegada de remessa ou carrinho de testemunho"
          value={reason}
          onChange={(event) => onReasonChange(event.target.value)}
        />
      </div>
    </Modal>
  );
}
