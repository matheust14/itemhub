import {
  BarChart2,
  Calculator,
  FileText,
  History,
  LayoutDashboard,
  MapPin,
  Package,
  ShieldAlert,
  Tags,
  UserCheck,
  Users,
} from "lucide-react";

import type { DashboardAdminNavItem, DashboardNavItem } from "./DashboardSidebar.js";

export const dashboardNavItems: DashboardNavItem[] = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard, section: "Principal" },
  { label: "Publicações", path: "/items", icon: Package, section: "Estoque" },
  { label: "Movimentações", path: "/movements", icon: History, section: "Estoque" },
  { label: "Categorias", path: "/categories", icon: Tags, section: "Estoque" },
  { label: "Estantes", path: "/locations", icon: MapPin, section: "Estoque" },
  { label: "Análise inteligente", path: "/inventory-analysis", icon: BarChart2, section: "Análise" },
  { label: "Relatórios", path: "/reports", icon: FileText, section: "Análise" },
  { label: "Calculadora", path: "/calculator", icon: Calculator, section: "Análise" },
];

export const dashboardAdminNavItems: DashboardAdminNavItem[] = [
  { label: "Aprovações", path: "/admin/approvals", icon: UserCheck, permission: "approveUsers" },
  {
    label: "Usuários e permissões",
    path: "/admin/users",
    icon: Users,
    permission: "managePermissions",
  },
  { label: "Auditoria & Logs", path: "/admin/logs", icon: ShieldAlert, permission: "viewAudit" },
];

export function getDashboardBreadcrumb(pathname: string): string {
  if (pathname === "/") return "Dashboard / Visão Geral";
  if (pathname === "/items") return "Estoque / Publicações";
  if (pathname === "/categories") return "Categorias / Organização";
  if (pathname === "/locations") return "Estantes / Localização Física";
  if (pathname === "/movements") return "Movimentações / Livro de Registro";
  if (pathname === "/calculator") return "Calculadora / Auxiliar";
  if (pathname === "/reports") return "Relatórios / Inventário & PDF";
  if (pathname === "/inventory-analysis") return "Estoque / Análise Inteligente";
  if (pathname === "/admin/logs") return "Administração / Trilha de Auditoria";
  if (pathname === "/admin/users") return "Administração / Usuários e Permissões";
  if (pathname === "/admin/approvals") return "Administração / Aprovação de Acessos";
  if (pathname === "/profile") return "Conta / Perfil";
  if (pathname === "/settings") return "Configurações / Preferências";
  return "Publicações / Detalhes";
}
