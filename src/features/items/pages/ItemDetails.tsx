import { ArrowLeft } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { usePermission } from "@/core/security/usePermission.js";
import { ItemNotesSection } from "@/features/notes";
import { useAuth } from "@/hooks/useAuth.js";
import { coreStore } from "@/services/api.js";
import { Attribution, Badge, Button, Card, Skeleton, useToast } from "@/shared/components";
import type { Item, StockMovement } from "@/shared/types";

import { ItemDetailAnalytics } from "../components/ItemDetailAnalytics.js";
import {
  ItemStockActions,
  ItemStockMovementHistory,
  ItemStockMovementModal,
} from "../components/ItemStockPanels.js";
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
      showToast("A saída não pode ser maior que a quantidade disponível.", "error");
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
              Quantidade em estoque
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
              <span className="text-xs text-ink-muted block mb-1.5">Situação da disponibilidade</span>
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

        <ItemStockActions
          canEdit={canEditItems}
          currentQty={currentQty}
          onOpenMovement={(type, quantity) => {
            setMoveType(type);
            if (quantity !== undefined) setMoveQty(quantity);
            setIsMoveModalOpen(true);
          }}
        />
      </div>

      <ItemDetailAnalytics movements={movements} />

      <ItemStockMovementHistory
        movements={movements}
        error={movementError}
        onRetry={() => setRetryVersion((value) => value + 1)}
      />

      <ItemNotesSection item={item} />

      <ItemStockMovementModal
        isOpen={isMoveModalOpen}
        isSaving={isSavingMove}
        type={moveType}
        quantity={moveQty}
        reason={moveReason}
        currentQty={currentQty}
        projectQty={projectQty}
        onClose={() => {
          if (!isSavingMove) setIsMoveModalOpen(false);
        }}
        onConfirm={handleRegisterMovement}
        onTypeChange={(type) => {
          setMoveType(type);
          if (type === "AJUSTE") setMoveQty(currentQty);
          else if (moveType === "AJUSTE") setMoveQty(1);
        }}
        onQuantityChange={setMoveQty}
        onReasonChange={setMoveReason}
      />
    </div>
  );
};
