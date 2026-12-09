export type ItemsSort = "NEWEST" | "NAME" | "QTY_DESC" | "QTY_ASC";
export type ItemsStatus = "" | "DISPONIVEL" | "ESTOQUE_BAIXO" | "INDISPONIVEL";

export interface ItemsViewSettings {
  search: string;
  category: string;
  location: string;
  status: ItemsStatus;
  sortBy: ItemsSort;
  viewMode: "GRID" | "TABLE";
}

export function readItemsViewSettings(uid?: string): ItemsViewSettings {
  const defaults: ItemsViewSettings = {
    search: "",
    category: "",
    location: "",
    status: "",
    sortBy: "NEWEST",
    viewMode: "GRID",
  };
  if (!uid) return defaults;
  try {
    const stored = JSON.parse(
      localStorage.getItem(`itemhub-items-view:${uid}`) || "{}"
    ) as Partial<ItemsViewSettings>;
    return {
      ...defaults,
      ...stored,
      status: ["DISPONIVEL", "ESTOQUE_BAIXO", "INDISPONIVEL"].includes(stored.status || "")
        ? stored.status!
        : "",
      sortBy: ["NEWEST", "NAME", "QTY_DESC", "QTY_ASC"].includes(stored.sortBy || "")
        ? stored.sortBy!
        : "NEWEST",
      viewMode: stored.viewMode === "TABLE" ? "TABLE" : "GRID",
    };
  } catch (error) {
    console.warn("Não foi possível carregar as preferências de publicações:", error);
    return defaults;
  }
}

export function generateNewItemCode(): string {
  return `PUB-${Math.floor(1000 + Math.random() * 9000)}`;
}

export function generateDuplicateItemCode(code: string): string {
  return `${code}_CP_${Math.floor(Math.random() * 1000)}`;
}
