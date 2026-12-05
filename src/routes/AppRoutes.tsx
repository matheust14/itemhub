import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { DashboardLayout } from "../layouts/DashboardLayout.js";
import { Login, Register, ForgotPassword } from "../pages/AuthPages.js";
import { Dashboard } from "../pages/Dashboard.js";
import { Items } from "../pages/Items.js";
import { ItemDetails } from "../pages/ItemDetails.js";
import { CategoriesAndLocations, MovementsHistory, Reports, AdminLogs } from "../pages/OperationalPages.js";
import { Calculator } from "../pages/Calculator.js";
import { Profile, Settings } from "../pages/ProfileAndSettings.js";
import { useAuth } from "../hooks/useAuth.js";
import { Skeleton } from "../components/UI.js";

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
        <Route path="/admin/logs" element={<ProtectedRoute><AdminLogs /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};
