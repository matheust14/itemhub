import React, { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";

import { can, type PermissionAction } from "@/core/security";

import { Button, Card, Skeleton } from "../components/UI.js";
import { TaxonomyProvider } from "../contexts/TaxonomyContext.js";
import { useAuth } from "../hooks/useAuth.js";
import { DashboardLayout } from "../layouts/DashboardLayout.js";

const Login = lazy(() => import("../pages/AuthPages.js").then((module) => ({ default: module.Login })));
const Register = lazy(() => import("../pages/AuthPages.js").then((module) => ({ default: module.Register })));
const ForgotPassword = lazy(() =>
  import("../pages/AuthPages.js").then((module) => ({ default: module.ForgotPassword }))
);
const PendingAccess = lazy(() =>
  import("../pages/AccessPages.js").then((module) => ({ default: module.PendingAccess }))
);
const AccessDenied = lazy(() =>
  import("../pages/AccessPages.js").then((module) => ({ default: module.AccessDenied }))
);
const VerifyEmail = lazy(() =>
  import("../pages/AccessPages.js").then((module) => ({ default: module.VerifyEmail }))
);
const AdminApprovals = lazy(() =>
  import("@/features/users").then((module) => ({ default: module.AdminApprovals }))
);
const Dashboard = lazy(() =>
  import("@/features/dashboard").then((module) => ({ default: module.Dashboard }))
);
const Items = lazy(() => import("@/features/items").then((module) => ({ default: module.Items })));
const ItemDetails = lazy(() =>
  import("@/features/items").then((module) => ({ default: module.ItemDetails }))
);
const CategoriesAndLocations = lazy(() =>
  import("@/features/taxonomy").then((module) => ({ default: module.CategoriesAndLocations }))
);
const MovementsHistory = lazy(() =>
  import("@/features/items").then((module) => ({ default: module.MovementsHistory }))
);
const Reports = lazy(() => import("@/features/reports").then((module) => ({ default: module.Reports })));
const AdminLogs = lazy(() => import("@/features/audit").then((module) => ({ default: module.AdminLogs })));
const Calculator = lazy(() =>
  import("@/features/calculator").then((module) => ({ default: module.Calculator }))
);
const Profile = lazy(() =>
  import("../pages/ProfileAndSettings.js").then((module) => ({ default: module.Profile }))
);
const Settings = lazy(() =>
  import("../pages/ProfileAndSettings.js").then((module) => ({ default: module.Settings }))
);
const AdminUsers = lazy(() => import("@/features/users").then((module) => ({ default: module.AdminUsers })));
const AdminMfa = lazy(() => import("../pages/AdminMfa.js").then((module) => ({ default: module.AdminMfa })));

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, approved, status } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-canvas p-8">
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
  return <DashboardLayout>{children}</DashboardLayout>;
};

const PermissionRoute: React.FC<{
  action: PermissionAction;
  label: string;
  children: React.ReactNode;
}> = ({ action, label, children }) => {
  const { role } = useAuth();
  return (
    <ProtectedRoute>
      {can(role, action) ? (
        children
      ) : (
        <Navigate to="/forbidden" replace state={{ message: `Você não tem permissão para ${label}.` }} />
      )}
    </ProtectedRoute>
  );
};

const PermissionDeniedPage: React.FC = () => {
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

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, status } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-canvas p-8">
        <Skeleton className="mx-auto mt-24 h-12 max-w-md" />
      </div>
    );
  }
  if (user && (status === "MFA_SETUP_REQUIRED" || status === "MFA_SIGN_IN_REQUIRED")) {
    return <Navigate to="/security/mfa" replace />;
  }
  return user ? <Navigate to="/" replace /> : <>{children}</>;
};

const AdminMfaRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, status } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-canvas p-8">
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

const AuthStatusRoute: React.FC<{ children: React.ReactNode; screen: "pending" | "verify" | "denied" }> = ({
  children,
  screen,
}) => {
  const { user, loading, approved, status } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen bg-canvas p-8">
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

const RouteSkeleton: React.FC = () => (
  <div className="min-h-screen bg-canvas p-4 sm:p-6 lg:p-8">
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

export const AppRoutes: React.FC = () => {
  return (
    <BrowserRouter>
      <TaxonomyProvider>
        <Suspense fallback={<RouteSkeleton />}>
          <Routes>
            {/* Rotas Públicas */}
            <Route
              path="/login"
              element={
                <PublicRoute>
                  <Login />
                </PublicRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicRoute>
                  <Register />
                </PublicRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicRoute>
                  <ForgotPassword />
                </PublicRoute>
              }
            />
            <Route
              path="/verify-email"
              element={
                <AuthStatusRoute screen="verify">
                  <VerifyEmail />
                </AuthStatusRoute>
              }
            />
            <Route
              path="/pending"
              element={
                <AuthStatusRoute screen="pending">
                  <PendingAccess />
                </AuthStatusRoute>
              }
            />
            <Route
              path="/access-denied"
              element={
                <AuthStatusRoute screen="denied">
                  <AccessDenied />
                </AuthStatusRoute>
              }
            />
            <Route
              path="/security/mfa"
              element={
                <AdminMfaRoute>
                  <AdminMfa />
                </AdminMfaRoute>
              }
            />

            {/* Rotas Protegidas de Negócio */}
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/items"
              element={
                <ProtectedRoute>
                  <Items />
                </ProtectedRoute>
              }
            />
            <Route
              path="/items/:id"
              element={
                <ProtectedRoute>
                  <ItemDetails />
                </ProtectedRoute>
              }
            />
            <Route
              path="/categories"
              element={
                <ProtectedRoute>
                  <CategoriesAndLocations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/locations"
              element={
                <ProtectedRoute>
                  <CategoriesAndLocations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/movements"
              element={
                <ProtectedRoute>
                  <MovementsHistory />
                </ProtectedRoute>
              }
            />
            <Route
              path="/calculator"
              element={
                <ProtectedRoute>
                  <Calculator />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <Reports />
                </ProtectedRoute>
              }
            />

            {/* Administração & Configurações */}
            <Route
              path="/admin/logs"
              element={
                <PermissionRoute action="viewAudit" label="visualizar a auditoria">
                  <AdminLogs />
                </PermissionRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <PermissionRoute action="managePermissions" label="gerenciar permissões">
                  <AdminUsers />
                </PermissionRoute>
              }
            />
            <Route
              path="/admin/approvals"
              element={
                <PermissionRoute action="approveUsers" label="aprovar usuários">
                  <AdminApprovals />
                </PermissionRoute>
              }
            />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <Profile />
                </ProtectedRoute>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/forbidden"
              element={
                <ProtectedRoute>
                  <PermissionDeniedPage />
                </ProtectedRoute>
              }
            />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </TaxonomyProvider>
    </BrowserRouter>
  );
};
