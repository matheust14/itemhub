import React, { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { TaxonomyProvider } from "@/contexts/TaxonomyContext.js";

import { RouteErrorBoundary } from "./RouteErrorBoundary.js";
import {
  AdminMfaRoute,
  AuthStatusRoute,
  NotFoundPage,
  PermissionDeniedPage,
  PermissionRoute,
  ProtectedRoute,
  PublicRoute,
  RouteSkeleton,
} from "./RouteGuards.js";

const Login = lazy(() => import("@/features/auth").then((module) => ({ default: module.Login })));
const Register = lazy(() => import("@/features/auth").then((module) => ({ default: module.Register })));
const ForgotPassword = lazy(() =>
  import("@/features/auth").then((module) => ({ default: module.ForgotPassword }))
);
const PendingAccess = lazy(() =>
  import("@/features/auth").then((module) => ({ default: module.PendingAccess }))
);
const AccessDenied = lazy(() =>
  import("@/features/auth").then((module) => ({ default: module.AccessDenied }))
);
const VerifyEmail = lazy(() => import("@/features/auth").then((module) => ({ default: module.VerifyEmail })));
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
const Notes = lazy(() => import("@/features/notes").then((module) => ({ default: module.NotesPage })));
const Reports = lazy(() => import("@/features/reports").then((module) => ({ default: module.Reports })));
const InventoryAnalysis = lazy(() =>
  import("@/features/inventory-analysis").then((module) => ({ default: module.InventoryAnalysisPage }))
);
const AdminLogs = lazy(() => import("@/features/audit").then((module) => ({ default: module.AdminLogs })));
const Calculator = lazy(() =>
  import("@/features/calculator").then((module) => ({ default: module.Calculator }))
);
const Profile = lazy(() => import("@/features/users").then((module) => ({ default: module.Profile })));
const Settings = lazy(() => import("@/features/users").then((module) => ({ default: module.Settings })));
const AdminUsers = lazy(() => import("@/features/users").then((module) => ({ default: module.AdminUsers })));
const AdminMfa = lazy(() => import("@/features/auth").then((module) => ({ default: module.AdminMfa })));

export const AppRoutes: React.FC = () => {
  return (
    <BrowserRouter>
      <TaxonomyProvider>
        <Suspense fallback={<RouteSkeleton />}>
          <RouteErrorBoundary>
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
                path="/organization"
                element={
                  <ProtectedRoute>
                    <CategoriesAndLocations />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/categories"
                element={
                  <ProtectedRoute>
                    <Navigate to="/organization?tab=category" replace />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/locations"
                element={
                  <ProtectedRoute>
                    <Navigate to="/organization?tab=location" replace />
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
                path="/notes"
                element={
                  <ProtectedRoute>
                    <Notes />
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
              <Route
                path="/inventory-analysis"
                element={
                  <PermissionRoute action="view" label="visualizar a análise de exemplares" standalone>
                    <InventoryAnalysis />
                  </PermissionRoute>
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
              <Route
                path="*"
                element={
                  <ProtectedRoute>
                    <NotFoundPage />
                  </ProtectedRoute>
                }
              />
            </Routes>
          </RouteErrorBoundary>
        </Suspense>
      </TaxonomyProvider>
    </BrowserRouter>
  );
};
