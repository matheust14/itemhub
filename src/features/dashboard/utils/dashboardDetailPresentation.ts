import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  LayoutGrid,
  type LucideIcon,
  MapPin,
  Package,
  PackageCheck,
  PackageSearch,
  PackageX,
} from "lucide-react";

import type { ModalTone } from "@/shared/components";
import type { Category, Item, Location } from "@/shared/types";

import { DASHBOARD_STATUS_LABELS, type DashboardDetailKind, type DashboardItemStatus } from "../types.js";

export interface DashboardDetailIdentity {
  icon: LucideIcon;
  tone: ModalTone;
}

interface DashboardDetailPresentationOptions {
  kind: DashboardDetailKind;
  itemStatus?: DashboardItemStatus;
  categoryId: string;
  filteredItems: Item[];
  filteredMovementCount: number;
  items: Item[];
  categories: Category[];
  locations: Location[];
}

export function getDashboardDetailPresentation({
  kind,
  itemStatus,
  categoryId,
  filteredItems,
  filteredMovementCount,
  items,
  categories,
  locations,
}: DashboardDetailPresentationOptions) {
  const title =
    kind === "items"
      ? itemStatus
        ? DASHBOARD_STATUS_LABELS[itemStatus]
        : "Publicações"
      : kind === "restock"
        ? "Precisam de reposição"
        : kind === "stock"
          ? "Exemplares"
          : kind === "categories"
            ? "Categorias"
            : kind === "locations"
              ? "Estantes"
              : "Movimentações";
  const totalLabel =
    kind === "items"
      ? "Publicações no Estoque"
      : kind === "restock"
        ? "Títulos para repor"
        : kind === "stock"
          ? "Exemplares cadastrados"
          : kind === "categories"
            ? "Categorias cadastradas"
            : kind === "locations"
              ? "Estantes cadastradas"
              : "Movimentações no período";
  const total =
    kind === "items" || kind === "restock"
      ? filteredItems.length
      : kind === "stock"
        ? filteredItems.reduce((sum, item) => sum + item.quantity, 0)
        : kind === "categories"
          ? categories.filter((category) => !categoryId || category.id === categoryId).length
          : kind === "locations"
            ? locations.filter(
                (location) =>
                  !categoryId ||
                  items.some((item) => item.locationId === location.id && item.categoryId === categoryId)
              ).length
            : filteredMovementCount;
  const chartTitle =
    kind === "movements"
      ? "Movimentações ao longo do tempo"
      : kind === "locations"
        ? "Exemplares por estante"
        : "Exemplares por categoria";
  const routePath =
    kind === "categories"
      ? "/categories"
      : kind === "locations"
        ? "/locations"
        : kind === "movements"
          ? "/movements"
          : kind === "items" && itemStatus
            ? `/items?status=${encodeURIComponent(itemStatus)}`
            : "/items";
  const navLabel =
    kind === "categories"
      ? "Abrir categorias"
      : kind === "locations"
        ? "Abrir estantes"
        : kind === "movements"
          ? "Abrir movimentações"
          : kind === "restock"
            ? "Ver lista de reposição"
            : "Abrir Estoque";

  return { title, totalLabel, total, chartTitle, routePath, navLabel };
}

const ITEM_STATUS_IDENTITY: Record<DashboardItemStatus, DashboardDetailIdentity> = {
  DISPONIVEL: { icon: PackageCheck, tone: "success" },
  ESTOQUE_BAIXO: { icon: AlertTriangle, tone: "warning" },
  INDISPONIVEL: { icon: PackageX, tone: "danger" },
  INATIVO: { icon: Package, tone: "accent" },
};

const KIND_IDENTITY: Record<DashboardDetailKind, DashboardDetailIdentity> = {
  items: { icon: Package, tone: "primary" },
  stock: { icon: Boxes, tone: "primary" },
  categories: { icon: LayoutGrid, tone: "accent" },
  locations: { icon: MapPin, tone: "accent" },
  movements: { icon: ArrowLeftRight, tone: "primary" },
  restock: { icon: PackageSearch, tone: "warning" },
};

export function getDashboardDetailIdentity(
  kind: DashboardDetailKind,
  itemStatus?: DashboardItemStatus
): DashboardDetailIdentity {
  if (kind === "items" && itemStatus) return ITEM_STATUS_IDENTITY[itemStatus];
  return KIND_IDENTITY[kind];
}
