import type { Item } from "@/shared/types";

export type DashboardDetailKind = "items" | "stock" | "categories" | "locations" | "movements";
export type DashboardDetailPeriod = "7d" | "30d" | "12m" | "custom";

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

export type DashboardMovementChange = { label: string; positive: boolean };
export type DashboardItemStatus = Item["status"];

export const DASHBOARD_STATUS_LABELS: Record<DashboardItemStatus, string> = {
  DISPONIVEL: "Disponíveis",
  ESTOQUE_BAIXO: "Estoque baixo",
  INDISPONIVEL: "Esgotados",
  INATIVO: "Inativos",
};
