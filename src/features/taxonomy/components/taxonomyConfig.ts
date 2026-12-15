import type { LucideIcon } from "lucide-react";
import { LibraryBig, Tag } from "lucide-react";

export type TaxonomyKindId = "category" | "location";

export interface TaxonomyKindConfig {
  id: TaxonomyKindId;
  label: string;
  singular: string;
  plural: string;
  badge: string;
  icon: LucideIcon;
  itemsParam: "category" | "location";
  accentText: string;
  accentBg: string;
  accentBorder: string;
  accentSolid: string;
  tabActive: string;
}

export const TAXONOMY_KINDS: Record<TaxonomyKindId, TaxonomyKindConfig> = {
  category: {
    id: "category",
    label: "Categorias",
    singular: "categoria",
    plural: "categorias",
    badge: "Categoria",
    icon: Tag,
    itemsParam: "category",
    accentText: "text-primary-text",
    accentBg: "bg-primary-soft",
    accentBorder: "border-primary/50",
    accentSolid: "bg-primary",
    tabActive: "text-primary-text",
  },
  location: {
    id: "location",
    label: "Estantes",
    singular: "estante",
    plural: "estantes",
    badge: "Estante",
    icon: LibraryBig,
    itemsParam: "location",
    accentText: "text-accent",
    accentBg: "bg-accent-soft",
    accentBorder: "border-accent/50",
    accentSolid: "bg-accent",
    tabActive: "text-accent",
  },
};

export const TAXONOMY_KIND_ORDER: TaxonomyKindId[] = ["category", "location"];
