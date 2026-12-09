import { ArrowLeft, ArrowRight, Calculator, History, Layers, TrendingDown, TrendingUp } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { usePermission } from "@/core/security/usePermission.js";
import { useAuth } from "@/hooks/useAuth.js";
import { coreStore } from "@/services/api.js";
import {
  Attribution,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
  UserByline,
  useToast,
} from "@/shared/components";
import type { Item, StockMovement } from "@/shared/types";

import { subscribeItem, subscribeItemStockMovements } from "../services/items.js";

export const ItemDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user } = useAuth();
  const canEditItems = usePermission("edit");

  const [item, setItem] = useState<Item | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [movementError, setMovementError] = useState("");
  const [retryVersion, setRetryVersion] = useState(0);

  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [isSavingMove, setIsSavingMove] = useState(false);
  const [moveType, setMoveType] = useState<StockMovement["type"]>("ENTRADA");
  const [moveQty, setMoveQty] = useState(1);
  const [moveReason, setMoveReason] = useState("");
  const previousUpdate = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setLoadError("");
    setMovementError("");
    previousUpdate.current = null;
    const unsubscribeItem = subscribeItem(
      id,
      (nextItem) => {
        if (!nextItem) {
          showToast("Publicação não encontrada.", "error");
          navigate("/items");
          return;
        }
        if (
          previousUpdate.current &&
          nextItem.updatedAt !== previousUpdate.current &&
          nextItem.updatedBy !== user?.uid
        ) {
          showToast(`Atualizado por ${nextItem.updatedByName || "Usuário desconhecido"} agora.`, "info");
        }
        previousUpdate.current = nextItem.updatedAt || null;
        setItem(nextItem);
        setLoading(false);
      },
      (error) => {
        console.error("Falha ao acompanhar a publicação:", error);
        setLoadError("Não foi possível carregar esta publicação. Verifique a conexão e tente novamente.");
        setLoading(false);
      }
    );
    const unsubscribeMovements = subscribeItemStockMovements(id, setMovements, (error) => {
      console.error("Falha ao acompanhar as movimentações:", error);
      setMovementError("Não foi possível carregar o histórico de movimentações.");
    });
    return () => {
      unsubscribeItem();
      unsubscribeMovements();
    };
  }, [id, navigate, showToast, user?.uid, retryVersion]);

  const persistMovement = async () => {
    if (!item) return;
    await coreStore.registerStockMovement(
      item.id,
      moveQty,
      moveType,
      moveReason || `Registro de ${moveType.toLowerCase()} manual`
    );
    showToast(`Movimentação de ${moveType} registrada com sucesso!`, "success");
    setIsMoveModalOpen(false);
    setMoveReason("");
    setMoveQty(1);
  };

  const handleRegisterMovement = async () => {
    if (!item || isSavingMove) return;
    if (moveType !== "AJUSTE" && moveQty < 1) {
      showToast("Informe uma quantidade maior que zero.", "error");
      return;
    }
    if (moveType === "SAIDA" && moveQty > currentQty) {
      showToast("A saída não pode ser maior que o saldo disponível.", "error");
      return;
    }
    if (moveQty > 1_000_000_000) {
      showToast("A quantidade excede o limite permitido.", "error");
      return;
    }
    setIsSavingMove(true);
    try {
      await persistMovement();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Erro ao registrar movimentação.", "error");
    } finally {
      setIsSavingMove(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6" aria-label="Carregando detalhes da publicação">
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-64" />
            <Skeleton className="h-3.5 w-40" />
          </div>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-72 lg:col-span-2 w-full rounded-2xl" />
          <Skeleton className="h-72 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-52 w-full rounded-2xl" />
      </div>
    );
  }

  if (loadError && !item) {
    return (
      <Card className="p-8 text-center">
        <p role="alert" className="text-sm font-medium text-danger">
          {loadError}
        </p>
        <Button variant="outline" className="mt-4" onClick={() => setRetryVersion((value) => value + 1)}>
          Tentar novamente
        </Button>
      </Card>
    );
  }

  if (!item) return null;

  const currentQty = item.quantity;
  const projectQty =
    moveType === "ENTRADA" ? currentQty + moveQty : moveType === "SAIDA" ? currentQty - moveQty : moveQty;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3.5">
        <Link
          to="/items"
          aria-label="Voltar para publicações"
          className="w-10 h-10 bg-surface hover:bg-surface-muted rounded-xl text-ink-secondary hover:text-ink motion-fast border border-line inline-flex items-center justify-center shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div className="min-w-0">
          <h1 className="font-display text-xl sm:text-2xl font-bold text-ink truncate">{item.name}</h1>
          <p className="text-xs text-ink-muted font-mono mt-0.5">
            Ficha de Literatura · Símbolo:{" "}
            <span className="text-ink-secondary font-semibold">{item.code}</span>
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 space-y-6">
          <div>
            <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-3">
              Estoque físico
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div className="p-4 bg-surface-muted/50 rounded-xl border border-line">
                <span className="text-xs text-ink-secondary block mb-1">Exemplares disponíveis</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-ink font-bold text-2xl sm:text-3xl tabular-nums">
                    {item.quantity.toLocaleString("pt-BR")}
                  </span>
                  <span className="text-ink-muted text-xs">{item.unit}</span>
                </div>
              </div>
              <div className="p-4 bg-surface-muted/50 rounded-xl border border-line">
                <span className="text-xs text-ink-secondary block mb-1">Alerta de reposição mínima</span>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-ink-secondary font-bold text-2xl sm:text-3xl tabular-nums">
                    {item.minQuantity.toLocaleString("pt-BR")}
                  </span>
                  <span className="text-ink-muted text-xs">{item.unit}</span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold text-ink-muted uppercase tracking-wider mb-2">
              Observações / Idiomas
            </h3>
            <p className="text-sm text-ink-secondary bg-surface-muted/40 border border-line p-4 rounded-xl leading-relaxed">
              {item.description || "Sem observações registradas."}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-line">
            <div>
              <span className="text-xs text-ink-muted block">Origem / Fornecedor</span>
              <span className="text-sm text-ink font-medium block mt-1">{item.supplier || "Betel"}</span>
            </div>
            <div>
              <span className="text-xs text-ink-muted block mb-1.5">Situação do estoque</span>
              <Badge status={item.status} />
            </div>
          </div>

          <div className="border-t border-line pt-4">
            <Attribution
              createdByName={item.createdByName}
              createdAt={item.createdAt}
              updatedByName={item.updatedByName}
              updatedAt={item.updatedAt}
            />
          </div>
        </Card>

        <Card className="flex flex-col justify-between space-y-6">
          <div>
            <h3 className="font-display font-semibold text-base text-ink mb-1.5 flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary-text" />
              Lançamento rápido
            </h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              Registre a retirada de publicações para carrinhos, balcões ou chegada de remessa.
            </p>
          </div>

          {canEditItems ? (
            <div className="space-y-2.5">
              <Button
                variant="primary"
                size="lg"
                className="w-full"
                onClick={() => {
                  setMoveType("ENTRADA");
                  setIsMoveModalOpen(true);
                }}
              >
                <TrendingUp className="w-4 h-4" />
                Lançar entrada (+)
              </Button>
              <Button
                variant="outline"
                size="lg"
                className="w-full hover:border-danger/40 hover:text-danger"
                onClick={() => {
                  setMoveType("SAIDA");
                  setMoveQty(1);
                  setIsMoveModalOpen(true);
                }}
              >
                <TrendingDown className="w-4 h-4 text-danger" />
                Lançar saída (−)
              </Button>
              <Button
                variant="secondary"
                size="lg"
                className="w-full"
                onClick={() => {
                  setMoveType("AJUSTE");
                  setMoveQty(currentQty);
                  setIsMoveModalOpen(true);
                }}
              >
                <Layers className="w-4 h-4 text-warning" />
                Ajustar saldo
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
      </div>

      <Card>
        <h3 className="font-display text-base font-semibold text-ink mb-4 flex items-center gap-2">
          <History className="w-4 h-4 text-primary-text" />
          Histórico de movimentações
        </h3>
        <div className="max-h-80 overflow-y-auto divide-y divide-line">
          {movementError ? (
            <div
              role="alert"
              className="rounded-xl border border-danger/30 bg-danger/5 p-4 text-center text-xs text-danger"
            >
              <p>{movementError}</p>
              <Button
                size="sm"
                variant="secondary"
                className="mt-3"
                onClick={() => setRetryVersion((value) => value + 1)}
              >
                Tentar novamente
              </Button>
            </div>
          ) : movements.length === 0 ? (
            <EmptyState
              icon={<History className="w-5 h-5" />}
              title="Nenhuma movimentação registrada"
              description="As entradas, saídas e ajustes desta publicação aparecerão aqui."
            />
          ) : (
            movements.map((m) => (
              <div key={m.id} className="py-3.5 px-1 flex justify-between items-center gap-4 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`font-semibold px-2 py-0.5 rounded-full border text-[11px] ${
                        m.type === "ENTRADA"
                          ? "bg-success/10 text-success border-success/20"
                          : m.type === "SAIDA"
                            ? "bg-danger/10 text-danger border-danger/20"
                            : "bg-warning/10 text-warning border-warning/20"
                      }`}
                    >
                      {m.type}
                    </span>
                    <span className="text-ink font-medium truncate">{m.reason}</span>
                  </div>
                  <div className="text-ink-muted text-[11px]">
                    <UserByline userName={m.userName} createdAt={m.createdAt} />
                  </div>
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span
                    className={`font-bold text-sm block ${
                      m.type === "ENTRADA"
                        ? "text-success"
                        : m.type === "SAIDA"
                          ? "text-danger"
                          : "text-warning"
                    }`}
                  >
                    {m.type === "ENTRADA" ? "+" : m.type === "SAIDA" ? "−" : "→"}
                    {m.quantity.toLocaleString("pt-BR")}
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    Saldo: {m.nextQuantity !== undefined ? m.nextQuantity.toLocaleString("pt-BR") : "—"}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      <Modal
        isOpen={isMoveModalOpen}
        onClose={() => {
          if (!isSavingMove) setIsMoveModalOpen(false);
        }}
        title={
          moveType === "ENTRADA"
            ? "Registrar entrada (+)"
            : moveType === "SAIDA"
              ? "Registrar saída (−)"
              : "Ajustar saldo"
        }
        onConfirm={handleRegisterMovement}
        confirmText={
          moveType === "ENTRADA"
            ? "Confirmar lançamento"
            : moveType === "SAIDA"
              ? "Registrar saída"
              : "Confirmar ajuste"
        }
        confirmVariant={moveType === "ENTRADA" ? "success" : moveType === "AJUSTE" ? "primary" : "danger"}
        isLoading={isSavingMove}
      >
        <div className="space-y-4">
          <div className="flex gap-1.5 p-1 bg-surface-muted rounded-xl border border-line">
            <button
              type="button"
              className={`flex-1 py-2 rounded-lg text-xs font-semibold motion-fast ${
                moveType === "ENTRADA"
                  ? "bg-success-solid text-white shadow-ih-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
              onClick={() => {
                setMoveType("ENTRADA");
                if (moveType === "AJUSTE") setMoveQty(1);
              }}
            >
              Entrada (+)
            </button>
            <button
              type="button"
              className={`flex-1 py-2 rounded-lg text-xs font-semibold motion-fast ${
                moveType === "SAIDA"
                  ? "bg-danger-solid text-white shadow-ih-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
              onClick={() => {
                setMoveType("SAIDA");
                if (moveType === "AJUSTE") setMoveQty(1);
              }}
            >
              Saída (−)
            </button>
            <button
              type="button"
              className={`flex-1 py-2 rounded-lg text-xs font-semibold motion-fast ${
                moveType === "AJUSTE"
                  ? "bg-warning-solid text-white shadow-ih-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
              onClick={() => {
                setMoveType("AJUSTE");
                setMoveQty(currentQty);
              }}
            >
              Ajuste
            </button>
          </div>

          <Input
            label={moveType === "AJUSTE" ? "Saldo após o ajuste" : "Quantidade de exemplares"}
            type="number"
            min={moveType === "AJUSTE" ? 0 : 1}
            value={moveQty}
            max={1_000_000_000}
            onChange={(e) => {
              const value = Number.parseInt(e.target.value, 10);
              setMoveQty(Math.max(moveType === "AJUSTE" ? 0 : 1, Number.isNaN(value) ? 0 : value));
            }}
          />

          <div className="p-3.5 bg-surface-muted/60 rounded-xl border border-line flex items-center justify-between text-xs">
            <div className="text-center">
              <span className="text-ink-muted text-[11px] block">Estoque atual</span>
              <span className="font-semibold text-ink-secondary tabular-nums">
                {currentQty.toLocaleString("pt-BR")} un
              </span>
            </div>
            <ArrowRight className="w-4 h-4 text-primary-text shrink-0" />
            <div className="text-center">
              <span className="text-ink-muted text-[11px] block">Estoque resultante</span>
              <span className={`font-bold tabular-nums ${projectQty <= 0 ? "text-danger" : "text-success"}`}>
                {projectQty.toLocaleString("pt-BR")} un
              </span>
            </div>
          </div>

          <Input
            label="Motivo / Justificativa"
            type="text"
            placeholder="Ex: Chegada de remessa ou carrinho de testemunho"
            value={moveReason}
            onChange={(e) => setMoveReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};
