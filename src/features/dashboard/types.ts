import type { Item } from "@/shared/types";

export type DashboardDetailKind = "items" | "stock" | "categories" | "locations" | "movements" | "restock";
export type DashboardDetailPeriod = "7d" | "30d" | "12m" | "custom";
export type DashboardOverviewPeriod = "7d" | "30d" | "90d" | "custom";

export interface DashboardDetailRange {
  start: Date;
  endExclusive: Date;
  previousStart: Date;
}

export interface DashboardChartRow {
  name: string;
  count: number;
  quantity: number;
}

export interface DashboardMovementChartRow {
  key: string;
  label: string;
  movementCount: number;
  netQuantity: number;
}

export interface DashboardMovementFlowRow {
  key: string;
  label: string;
  entradas: number;
  saidas: number;
}

export type DashboardMovementChange = { label: string; positive: boolean; neutral?: boolean };
export type DashboardItemStatus = Item["status"];

export const DASHBOARD_STATUS_LABELS: Record<DashboardItemStatus, string> = {
  DISPONIVEL: "Disponíveis",
  ESTOQUE_BAIXO: "Abaixo do mínimo",
  INDISPONIVEL: "Esgotados",
  INATIVO: "Inativos",
};

export interface DashboardChartPoint {
  name: string;
  fullName: string;
  quantidade: number;
}

export interface DashboardTrendPoint {
  key: string;
  label: string;
  entradas: number;
  saidas: number;
}

export interface DashboardStatusSlice {
  status: DashboardItemStatus;
  name: string;
  value: number;
}

export interface DashboardCategoryBar {
  name: string;
  fullName: string;
  quantidade: number;
  titulos: number;
}

export interface DashboardActivity {
  id: string;
  itemId: string;
  itemName: string;
  userName: string;
  action: string;
  createdAt: string;
}

export interface DashboardMetrics {
  totalItems: number;
  disponivel: number;
  estoqueBaixo: number;
  indisponivel: number;
  totalStockQuantity: number;
}

export interface DashboardPeriodMovementsSummary {
  currentCount: number;
  previousCount: number;
  currentQuantity: number;
  previousQuantity: number;
  entradas: number;
  saidas: number;
  deltaPercent: number | null;
}
