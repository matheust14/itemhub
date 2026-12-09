import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

import type { Category, Location } from "@/shared/types";

import { useAuth } from "../hooks/useAuth.js";
import { coreStore } from "../services/api.js";

interface TaxonomyContextValue {
  categories: Category[];
  locations: Location[];
  loading: boolean;
  error: string;
  retry: () => void;
}

const TaxonomyContext = createContext<TaxonomyContextValue | null>(null);

export const TaxonomyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, approved, loading: authLoading } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [pending, setPending] = useState(new Set(["categories", "locations"]));
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !approved) {
      setCategories([]);
      setLocations([]);
      setPending(new Set());
      setError("");
      return;
    }

    let active = true;
    const waiting = new Set(["categories", "locations"]);
    setPending(new Set(waiting));
    setError("");
    const markReady = (kind: string) => {
      waiting.delete(kind);
      if (active && waiting.size === 0) setPending(new Set());
    };
    const handleError = (key: string, label: string, value: Error) => {
      console.error(`Falha ao acompanhar ${label}:`, value);
      if (active) {
        setError(`Não foi possível sincronizar ${label}. Verifique a conexão e tente novamente.`);
        markReady(key);
      }
    };
    const unsubscribeCategories = coreStore.subscribeTaxonomy(
      "categories",
      (records) => {
        if (active) setCategories(records);
        markReady("categories");
      },
      (value) => handleError("categories", "categorias", value)
    );
    const unsubscribeLocations = coreStore.subscribeTaxonomy(
      "locations",
      (records) => {
        if (active) setLocations(records);
        markReady("locations");
      },
      (value) => handleError("locations", "estantes", value)
    );

    return () => {
      active = false;
      unsubscribeCategories();
      unsubscribeLocations();
    };
  }, [authLoading, user, approved, revision]);

  const value = useMemo(
    () => ({
      categories,
      locations,
      loading: authLoading || pending.size > 0,
      error,
      retry: () => setRevision((value) => value + 1),
    }),
    [authLoading, categories, locations, pending, error]
  );

  return <TaxonomyContext.Provider value={value}>{children}</TaxonomyContext.Provider>;
};

export function useTaxonomy(): TaxonomyContextValue {
  const context = useContext(TaxonomyContext);
  if (!context) throw new Error("useTaxonomy precisa ser usado dentro de TaxonomyProvider.");
  return context;
}
