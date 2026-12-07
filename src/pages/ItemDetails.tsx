import React, { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { coreStore, Item, StockMovement } from "../services/api.js";
import { Card, Button, Input, Badge, Modal, Skeleton, Attribution, UserByline, useToast } from "../components/UI.js";
import { ArrowLeft, Layers, Calculator, History, TrendingUp, TrendingDown, ArrowRight } from "lucide-react";
import { useAuth } from "../hooks/useAuth.js";
import { subscribeItem, subscribeItemStockMovements } from "../services/items.js";

export const ItemDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { user, role } = useAuth();

  const [item, setItem] = useState<Item | null>(null);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [movementError, setMovementError] = useState("");
  const [retryVersion, setRetryVersion] = useState(0);

  // Movimentação rápida
  const [isMoveModalOpen, setIsMoveModalOpen] = useState(false);
  const [isSavingMove, setIsSavingMove] = useState(false);
  const [moveType, setMoveType] = useState<StockMovement["type"]>('ENTRADA');
  const [moveQty, setMoveQty] = useState(1);
  const [moveReason, setMoveReason] = useState("");
  const previousUpdate = useRef<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setLoadError("");
    setMovementError("");
    previousUpdate.current = null;
    const unsubscribeItem = subscribeItem(id, (nextItem) => {
      if (!nextItem) {
        showToast("Publicação não encontrada.", "error");
        navigate("/items");
        return;
      }
      if (
        previousUpdate.current
        && nextItem.updatedAt !== previousUpdate.current
        && nextItem.updatedBy !== user?.uid
      ) {
        showToast(`Atualizado por ${nextItem.updatedByName || "Usuário desconhecido"} agora.`, "info");
      }
      previousUpdate.current = nextItem.updatedAt || null;
      setItem(nextItem);
      setLoading(false);
    }, (error) => {
      console.error("Falha ao acompanhar a publicação:", error);
      setLoadError("Não foi possível carregar esta publicação. Verifique a conexão e tente novamente.");
      setLoading(false);
    });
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
    await coreStore.registerStockMovement(item.id, moveQty, moveType, moveReason || `Registro de ${moveType.toLowerCase()} manual`);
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
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-64 lg:col-span-2 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (loadError && !item) {
    return (
      <Card className="p-8 text-center text-red-300">
        <p role="alert" className="text-sm font-semibold">{loadError}</p>
        <Button variant="outline" className="mt-4" onClick={() => setRetryVersion((value) => value + 1)}>
          Tentar novamente
        </Button>
      </Card>
    );
  }

  if (!item) return null;
  const canManageItem = ["USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"].includes(role);

  // Cálculo ao vivo do estoque após a operação
  const currentQty = item.quantity;
  const projectQty = moveType === 'ENTRADA'
    ? currentQty + moveQty
    : moveType === 'SAIDA'
      ? currentQty - moveQty
      : moveQty;

  return (
    <div className="space-y-6">
      {/* Voltar e Título */}
      <div className="flex items-center gap-3">
        <Link to="/items" className="p-2.5 bg-dark-800 hover:bg-dark-700 rounded-xl text-gray-400 hover:text-white transition-colors border border-dark-700/80">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-gray-100">{item.name}</h1>
          <p className="text-xs text-gray-500 font-mono">Ficha de Literatura &bull; Símbolo: {item.code}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Informações Centrais */}
        <Card className="lg:col-span-2 space-y-6">
          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase font-mono tracking-wider mb-3">Informações de Estoque Físico</h3>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-4 bg-dark-900/50 rounded-xl border border-dark-700/60 shadow-inner">
                <span className="text-gray-500 block mb-1">Exemplares Disponíveis</span>
                <span className="font-mono text-white font-black text-2xl">{item.quantity}</span>
                <span className="text-gray-500 text-xs ml-1.5">{item.unit}</span>
              </div>
              <div className="p-4 bg-dark-900/50 rounded-xl border border-dark-700/60 shadow-inner">
                <span className="text-gray-500 block mb-1">Alerta de Reposição Mínima</span>
                <span className="font-mono text-gray-300 font-black text-2xl">{item.minQuantity}</span>
                <span className="text-gray-500 text-xs ml-1.5">{item.unit}</span>
              </div>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold text-gray-400 uppercase font-mono tracking-wider mb-2">Observações Adicionais / Idiomas</h3>
            <p className="text-xs text-gray-300 bg-dark-900/40 border border-dark-700/60 p-4 rounded-xl leading-relaxed">
              {item.description || "Sem observações registradas."}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2 border-t border-dark-700/60">
            <div>
              <span className="text-gray-500 block">Origem / Fornecedor</span>
              <span className="text-gray-200 font-medium block mt-1">{item.supplier || "Betel"}</span>
            </div>
            <div>
              <span className="text-gray-500 block mb-1">Situação do Estoque</span>
              <Badge status={item.status} />
            </div>
          </div>
          <div className="border-t border-dark-700/60 pt-3">
            <Attribution
              createdByName={item.createdByName}
              createdAt={item.createdAt}
              updatedByName={item.updatedByName}
              updatedAt={item.updatedAt}
            />
          </div>
        </Card>

        {/* Painel de Lançamento Rápido */}
        <Card className="flex flex-col justify-between space-y-6">
          <div>
            <h3 className="font-bold text-sm text-gray-200 mb-2 flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary-500" />
              Lançamento Rápido
            </h3>
            <p className="text-xs text-gray-400 leading-relaxed mb-4">
              Registre a retirada de publicações para carrinhos, balcões ou chegada de remessa.
            </p>
          </div>

          {canManageItem ? <div className="space-y-2.5">
            <Button
              variant="primary"
              className="w-full gap-2 text-xs py-3 font-semibold shadow-lg shadow-primary-500/20"
              onClick={() => { setMoveType('ENTRADA'); setIsMoveModalOpen(true); }}
            >
              <TrendingUp className="w-4 h-4 text-green-300" />
              Lançar Entrada (+)
            </Button>
            <Button
              variant="secondary"
              className="w-full gap-2 text-xs py-3 font-semibold hover:border-red-500/50 hover:bg-red-500/10 text-red-300"
              onClick={() => { setMoveType('SAIDA'); setMoveQty(1); setIsMoveModalOpen(true); }}
            >
              <TrendingDown className="w-4 h-4 text-red-400" />
              Lançar Saída (-)
            </Button>
            <Button
              variant="outline"
              className="w-full gap-2 text-xs py-3 font-semibold"
              onClick={() => { setMoveType('AJUSTE'); setMoveQty(currentQty); setIsMoveModalOpen(true); }}
            >
              <Layers className="w-4 h-4 text-yellow-400" />
              Ajustar saldo
            </Button>
            <Link to="/calculator" className="block pt-2">
              <Button variant="outline" className="w-full gap-2 text-xs py-2.5">
                <Calculator className="w-4 h-4 text-accent-blue" />
                Abrir Calculadora Auxiliar
              </Button>
            </Link>
          </div> : <p className="text-xs text-gray-400">Seu papel permite apenas consultar esta publicação.</p>}
        </Card>
      </div>

      {/* Histórico específico do item */}
      <Card>
        <h3 className="text-sm font-bold text-gray-200 mb-4 flex items-center gap-2">
          <History className="w-4 h-4 text-primary-500" />
          Histórico de Lançamentos desta Publicação
        </h3>
        <div className="space-y-2 max-h-72 overflow-y-auto pr-2 custom-scrollbar">
          {movementError ? (
            <div role="alert" className="rounded-xl border border-red-500/30 p-4 text-center text-xs text-red-300">
              <p>{movementError}</p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={() => setRetryVersion((value) => value + 1)}>
                Tentar novamente
              </Button>
            </div>
          ) : movements.length === 0 ? (
            <p className="text-xs text-gray-500 p-8 text-center italic border border-dashed border-dark-700/60 rounded-xl">
              Nenhuma movimentação registrada para esta publicação.
            </p>
          ) : (
            movements.map(m => (
              <div key={m.id} className="p-3.5 bg-dark-900/40 rounded-xl border border-dark-700/60 flex justify-between items-center text-xs hover:bg-dark-900/60 transition-colors">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`font-mono font-bold px-2 py-0.5 rounded text-[10px] ${
                      m.type === 'ENTRADA' ? 'bg-green-500/10 text-green-400 border border-green-500/20' : m.type === 'SAIDA' ? 'bg-red-500/10 text-red-400 border border-red-500/20' : 'bg-yellow-500/10 text-yellow-300 border border-yellow-500/20'
                    }`}>
                      {m.type}
                    </span>
                    <span className="text-gray-200 font-semibold">{m.reason}</span>
                  </div>
                  <span className="text-gray-500 text-[10px] block font-mono">
                    <UserByline userName={m.userName} createdAt={m.createdAt} />
                  </span>
                </div>
                <div className="text-right font-mono">
                  <span className={`font-bold text-sm block ${m.type === 'ENTRADA' ? 'text-green-400' : m.type === 'SAIDA' ? 'text-red-400' : 'text-yellow-300'}`}>
                    {m.type === 'ENTRADA' ? '+' : m.type === 'SAIDA' ? '-' : '→'}{m.quantity}
                  </span>
                  <span className="text-[10px] text-gray-500">Saldo: {m.nextQuantity ?? '-'}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Modal de Movimentação Rápida */}
      <Modal
        isOpen={isMoveModalOpen}
        onClose={() => {
          if (!isSavingMove) setIsMoveModalOpen(false);
        }}
        title={moveType === 'ENTRADA' ? "Registrar Entrada (+)" : moveType === 'SAIDA' ? "Registrar Saída (-)" : "Ajustar saldo"}
        onConfirm={handleRegisterMovement}
        confirmText={moveType === 'ENTRADA' ? "Confirmar Lançamento" : moveType === 'SAIDA' ? "Registrar saída" : "Confirmar ajuste"}
        confirmVariant={moveType === 'ENTRADA' ? 'success' : moveType === 'AJUSTE' ? 'primary' : 'danger'}
        isLoading={isSavingMove}
      >
        <div className="space-y-4">
          <div className="flex gap-2 p-1 bg-dark-900 rounded-xl border border-dark-700">
            <button
              type="button"
              className={`flex-1 p-2 rounded-lg text-xs font-bold transition-all ${moveType === 'ENTRADA' ? 'bg-green-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
              onClick={() => { setMoveType('ENTRADA'); if (moveType === 'AJUSTE') setMoveQty(1); }}
            >
              ENTRADA (+)
            </button>
            <button
              type="button"
              className={`flex-1 p-2 rounded-lg text-xs font-bold transition-all ${moveType === 'SAIDA' ? 'bg-red-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
              onClick={() => { setMoveType('SAIDA'); if (moveType === 'AJUSTE') setMoveQty(1); }}
            >
              SAÍDA (-)
            </button>
            <button
              type="button"
              className={`flex-1 p-2 rounded-lg text-xs font-bold transition-all ${moveType === 'AJUSTE' ? 'bg-yellow-600 text-white shadow-md' : 'text-gray-400 hover:text-white'}`}
              onClick={() => { setMoveType('AJUSTE'); setMoveQty(currentQty); }}
            >
              AJUSTE
            </button>
          </div>

          <Input
            label={moveType === 'AJUSTE' ? "Saldo após o ajuste" : "Quantidade de Exemplares"}
            type="number"
            min={moveType === 'AJUSTE' ? 0 : 1}
            value={moveQty}
            max={1_000_000_000}
            onChange={(e) => {
              const value = Number.parseInt(e.target.value, 10);
              setMoveQty(Math.max(moveType === 'AJUSTE' ? 0 : 1, Number.isNaN(value) ? 0 : value));
            }}
          />

          {/* Pré-visualização do Estoque Resultante */}
          <div className="p-3 bg-dark-900/60 rounded-xl border border-dark-700/80 flex items-center justify-between text-xs">
            <div className="text-center">
              <span className="text-gray-500 text-[10px] block">Estoque Atual</span>
              <span className="font-mono font-bold text-gray-300">{currentQty} un</span>
            </div>
            <ArrowRight className="w-4 h-4 text-primary-500 shrink-0" />
            <div className="text-center">
              <span className="text-gray-500 text-[10px] block">Estoque Resultante</span>
              <span className={`font-mono font-bold ${projectQty <= 0 ? 'text-red-400' : 'text-green-400'}`}>{projectQty} un</span>
            </div>
          </div>

          <Input
            label="Motivo / Justificativa"
            type="text"
            placeholder="Ex: Chegada de Remessa ou Carrinho de Testemunho"
            value={moveReason}
            onChange={(e) => setMoveReason(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
};
