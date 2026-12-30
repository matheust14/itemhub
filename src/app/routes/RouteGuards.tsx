import React from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { can, type PermissionAction } from "@/core/security";
import { useAuth } from "@/hooks/useAuth.js";
import { Button, Card, Skeleton } from "@/shared/components";

import { DashboardLayout } from "../layouts/DashboardLayout.js";

export const ProtectedRoute: React.FC<{ children: React.ReactNode; standalone?: boolean }> = ({
  children,
  standalone = false,
}) => {
  const { user, loading, approved, status } = useAuth();
  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas p-8">
        <Skeleton className="mx-auto mt-24 h-12 max-w-md" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (status === "MFA_SETUP_REQUIRED" || status === "MFA_SIGN_IN_REQUIRED") {
    return <Navigate to="/security/mfa" replace />;
  }
  if (status === "UNVERIFIED") return <Navigate to="/verify-email" replace />;
  if (!approved) {
    return (
      <Navigate
        to={
          status === "REJECTED" || status === "BLOCKED" || status === "REMOVED"
            ? "/access-denied"
            : "/pending"
        }
        replace
      />
    );
  }
  return standalone ? <>{children}</> : <DashboardLayout>{children}</DashboardLayout>;
};

export const PermissionRoute: React.FC<{
  action: PermissionAction;
  label: string;
  children: React.ReactNode;
  standalone?: boolean;
}> = ({ action, label, children, standalone = false }) => {
  const { role } = useAuth();
  return (
    <ProtectedRoute standalone={standalone}>
      {can(role, action) ? (
        children
      ) : (
        <Navigate to="/forbidden" replace state={{ message: `Você não tem permissão para ${label}.` }} />
      )}
    </ProtectedRoute>
  );
};

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();
  return (
    <Card className="mx-auto max-w-xl space-y-4 p-6 text-center">
      <h1 className="font-display text-xl font-bold text-ink">Página não encontrada</h1>
      <p className="text-sm text-ink-secondary">
        O endereço acessado não existe ou foi movido. Verifique o link ou volte ao início.
      </p>
      <Button className="mx-auto" onClick={() => navigate("/", { replace: true })}>
        Voltar ao início
      </Button>
    </Card>
  );
};

export const PermissionDeniedPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { message?: string } | null;
  return (
    <Card className="mx-auto max-w-xl space-y-4 p-6 text-center">
      <h1 className="font-display text-xl font-bold text-ink">Acesso restrito</h1>
      <p className="text-sm text-ink-secondary">
        {state?.message || "Seu papel atual não permite acessar este recurso."}
      </p>
      <Button className="mx-auto" onClick={() => navigate("/", { replace: true })}>
        Voltar ao painel
      </Button>
    </Card>
  );
};

export const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, status } = useAuth();
  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas p-8">
        <Skeleton className="mx-auto mt-24 h-12 max-w-md" />
      </div>
    );
  }
  if (user && (status === "MFA_SETUP_REQUIRED" || status === "MFA_SIGN_IN_REQUIRED")) {
    return <Navigate to="/security/mfa" replace />;
  }
  return user ? <Navigate to="/" replace /> : <>{children}</>;
};

export const AdminMfaRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, status } = useAuth();
  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas p-8">
        <Skeleton className="mx-auto mt-24 h-12 max-w-md" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (status !== "MFA_SETUP_REQUIRED" && status !== "MFA_SIGN_IN_REQUIRED") {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
};

export const AuthStatusRoute: React.FC<{
  children: React.ReactNode;
  screen: "pending" | "verify" | "denied";
}> = ({ children, screen }) => {
  const { user, loading, approved, status } = useAuth();
  if (loading) {
    return (
      <div className="min-h-dvh bg-canvas p-8">
        <Skeleton className="mx-auto mt-24 h-12 max-w-md" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (approved) return <Navigate to="/" replace />;
  const denied = status === "REJECTED" || status === "BLOCKED" || status === "REMOVED";
  if (screen === "verify") {
    if (status === "UNVERIFIED") return <>{children}</>;
    return <Navigate to={denied ? "/access-denied" : "/pending"} replace />;
  }
  if (status === "UNVERIFIED") return <Navigate to="/verify-email" replace />;
  if (screen === "denied") {
    if (denied) return <>{children}</>;
    return <Navigate to="/pending" replace />;
  }
  if (denied) return <Navigate to="/access-denied" replace />;
  return <>{children}</>;
};

export const RouteSkeleton: React.FC = () => (
  <div className="min-h-dvh bg-canvas p-4 sm:p-6 lg:p-8">
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton key={index} className="h-36 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-16 w-full rounded-2xl" />
      <div className="space-y-2.5">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    </div>
  </div>
);
