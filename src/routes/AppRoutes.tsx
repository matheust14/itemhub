import React, { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { DashboardLayout } from "../layouts/DashboardLayout.js";
import { Login, Register, ForgotPassword } from "../pages/AuthPages.js";
import { useAuth } from "../hooks/useAuth.js";
import { Skeleton } from "../components/UI.js";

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
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#050812] p-8"><Skeleton className="mx-auto mt-24 h-12 max-w-md" /></div>;
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <DashboardLayout>{children}</DashboardLayout>;
};

const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, role, loading } = useAuth();
  if (loading) {
    return <div className="min-h-screen bg-[#050812] p-8"><Skeleton className="mx-auto mt-24 h-12 max-w-md" /></div>;
  }
  if (!user) return <Navigate to="/login" replace />;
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

export const AppRoutes: React.FC = () => {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="min-h-screen bg-[#050812] p-6"><Skeleton className="mx-auto mt-12 h-48 max-w-4xl rounded-2xl" /></div>}>
       <Routes>
        {/* Rotas Públicas */}
        <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />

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
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
       </Routes>
      </Suspense>
    </BrowserRouter>
  );
};
