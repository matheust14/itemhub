export type PublicationSituation = "ESGOTADA" | "ALERTA" | "NORMAL" | "INATIVA";
export type AiRiskLevel = "baixo" | "medio" | "alto" | "critico";

export interface StockPublication {
  id: string;
  publicacao: string;
  codigo: string;
  categoria: string;
  quantidadeDisponivel: number;
  estoqueMinimo: number;
  unidade: string;
  situacao: PublicationSituation;
  razaoDisponivelMinimo: number | null;
  ultimaMovimentacao: string | null;
  semMovimentacao90Dias: boolean;
}

export interface CategoryStockDistribution {
  categoria: string;
  publicacoes: number;
  exemplares: number;
}

export interface StockIndicators {
  totalPublicacoes: number;
  totalExemplares: number;
  exemplaresDisponiveis: number;
  esgotadas: number;
  emAlerta: number;
  normal: number;
  inativas: number;
  percentuais: {
    esgotadas: number;
    emAlerta: number;
    normal: number;
    inativas: number;
  };
  distribuicaoCategorias: CategoryStockDistribution[];
  semMovimentacao90Dias: number;
  diasLimiteSemMovimentacao: number;
}

export interface PrioritizedStockAlert {
  publicacao: string;
  situacao: string;
  motivo: string;
  acaoSugerida: string;
}

export interface ReplenishmentSuggestion {
  publicacao: string;
  quantidadeSugerida: number;
  justificativa: string;
}

export interface AiStockAnalysis {
  resumoGeral: string;
  nivelRisco: AiRiskLevel;
  alertasPrioritarios: PrioritizedStockAlert[];
  sugestoesReposicao: ReplenishmentSuggestion[];
  padroesIdentificados: string[];
  riscos: string[];
  recomendacoes: string[];
}

export interface InventoryAnalysisSnapshot {
  indicadores: StockIndicators;
  publicacoes: StockPublication[];
  publicacoesCriticas: Array<
    Omit<StockPublication, "id" | "razaoDisponivelMinimo" | "ultimaMovimentacao" | "semMovimentacao90Dias">
  >;
  top10Criticas: StockPublication[];
  analiseIA: AiStockAnalysis | null;
  analiseGeradaEm: string | null;
  /** Identificador do modelo Gemini usado na última análise (ex.: "gemini-3.5-flash-lite"). */
  analiseModelo?: string | null;
  cache?: boolean;
}
