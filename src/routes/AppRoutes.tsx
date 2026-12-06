import React, { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { DashboardLayout } from "../layouts/DashboardLayout.js";
import { useAuth } from "../hooks/useAuth.js";
import { Skeleton } from "../components/UI.js";
import { TaxonomyProvider } from "../contexts/TaxonomyContext.js";

const Login = lazy(() => import("../pages/AuthPages.js").then((module) => ({ default: module.Login })));
const Register = lazy(() => import("../pages/AuthPages.js").then((module) => ({ default: module.Register })));
const ForgotPassword = lazy(() => import("../pages/AuthPages.js").then((module) => ({ default: module.ForgotPassword })));
const PendingAccess = lazy(() => import("../pages/AccessPages.js").then((module) => ({ default: module.PendingAccess })));
const AccessDenied = lazy(() => import("../pages/AccessPages.js").then((module) => ({ default: module.AccessDenied })));
const VerifyEmail = lazy(() => import("../pages/AccessPages.js").then((module) => ({ default: module.VerifyEmail })));
const AdminApprovals = lazy(() => import("../pages/AdminApprovals.js").then((module) => ({ default: module.AdminApprovals })));
const Dashboard = lazy(() => import("../pages/Dashboard.js").then((module) => ({ default: module.Dashboard })));
const Items = lazy(() => import("../pages/Items.js").then((module) => ({ default: module.Items })));
const ItemDetails = lazy(() => import("../pages/ItemDetails.js").then((module) => ({ default: module.ItemDetails })));
const CategoriesAndLocations = lazy(() => import("../pages/OperationalPages.js").then((module) => ({ default: module.CategoriesAndLocations })));
const MovementsHistory = lazy(() => import("../pages/OperationalPages.js").then((module) => ({ default: module.MovementsHistory })));
const Reports = lazy(() => import("../pages/OperationalPages.js").then((module) => ({ default: module.Reports })));
const AdminLogs = lazy(() => import("../pages/OperationalPages.js").then((module) => ({ default: module.AdminLogs })));
const Calculator = lazy(() => import("../pages/Calculator.js").then((module) => ({ default: module.Calculator })));
const Profile = lazy(() => import("../pages/ProfileAndSettings.js").then((module) => ({ default: module.Profile })));
const Settings = lazy(() => import("../pages/ProfileAndSettings.js").then((module) => ({ default: module.Settings })));
const AdminUsers = lazy(() => import("../pages/AdminUsers.js").then((module) => ({ default: module.AdminUsers })));

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, approved, status } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#050812] p-8"><Skeleton className="mx-auto mt-24 h-12 max-w-md" /></div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (status === "UNVERIFIED") return <Navigate to="/verify-email" replace />;
  if (!approved) {
    return <Navigate to={status === "REJECTED" || status === "BLOCKED" ? "/access-denied" : "/pending"} replace />;
  }
  return <DashboardLayout>{children}</DashboardLayout>;
};

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, role, loading, approved, status } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#050812] p-8"><Skeleton className="mx-auto mt-24 h-12 max-w-md" /></div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (status === "UNVERIFIED") return <Navigate to="/verify-email" replace />;
  if (!approved) {
    return <Navigate to={status === "REJECTED" || status === "BLOCKED" ? "/access-denied" : "/pending"} replace />;
  }
  if (!["ADMIN", "SUPER_ADMIN"].includes(role)) return <Navigate to="/" replace />;
  return <DashboardLayout>{children}</DashboardLayout>;
};

const PublicRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#050812] p-8"><Skeleton className="mx-auto mt-24 h-12 max-w-md" /></div>;
  }
  return user ? <Navigate to="/" replace /> : <>{children}</>;
};

const AuthStatusRoute: React.FC<{ children: React.ReactNode; screen: "pending" | "verify" | "denied" }> = ({ children, screen }) => {
  const { user, loading, approved, status } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#050812] p-8"><Skeleton className="mx-auto mt-24 h-12 max-w-md" /></div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (approved) return <Navigate to="/" replace />;
  const denied = status === "REJECTED" || status === "BLOCKED";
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
  <div className="min-h-screen bg-[#050812] p-4 sm:p-6">
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="aspect-square rounded-2xl" />)}
      </div>
      <Skeleton className="h-16 w-full rounded-2xl" />
      <div className="space-y-2">
        {Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-14 w-full rounded-xl" />)}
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
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
        <Route path="/verify-email" element={<AuthStatusRoute screen="verify"><VerifyEmail /></AuthStatusRoute>} />
        <Route path="/pending" element={<AuthStatusRoute screen="pending"><PendingAccess /></AuthStatusRoute>} />
        <Route path="/access-denied" element={<AuthStatusRoute screen="denied"><AccessDenied /></AuthStatusRoute>} />

        {/* Rotas Protegidas de Negócio */}
        <Route path="/" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/items" element={<ProtectedRoute><Items /></ProtectedRoute>} />
        <Route path="/items/:id" element={<ProtectedRoute><ItemDetails /></ProtectedRoute>} />
        <Route path="/categories" element={<ProtectedRoute><CategoriesAndLocations /></ProtectedRoute>} />
        <Route path="/locations" element={<ProtectedRoute><CategoriesAndLocations /></ProtectedRoute>} />
        <Route path="/movements" element={<ProtectedRoute><MovementsHistory /></ProtectedRoute>} />
        <Route path="/calculator" element={<ProtectedRoute><Calculator /></ProtectedRoute>} />
        <Route path="/reports" element={<ProtectedRoute><Reports /></ProtectedRoute>} />

        {/* Administração & Configurações */}
        <Route path="/admin/logs" element={<AdminRoute><AdminLogs /></AdminRoute>} />
        <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />
        <Route path="/admin/approvals" element={<AdminRoute><AdminApprovals /></AdminRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
         </Routes>
        </Suspense>
      </TaxonomyProvider>
    </BrowserRouter>
  );
};
