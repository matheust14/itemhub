import React from "react";
import { useLocation } from "react-router-dom";

import { ErrorBoundary } from "@/shared/components";

export const RouteErrorBoundary: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  return (
    <ErrorBoundary
      resetKey={location.pathname}
      title="Não foi possível abrir esta tela."
      description="O conteúdo desta rota encontrou um erro inesperado. Tente novamente."
    >
      {children}
    </ErrorBoundary>
  );
};
