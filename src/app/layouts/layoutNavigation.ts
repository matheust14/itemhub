import type { LucideIcon } from "lucide-react";
import {
  BarChart2,
  Calculator,
  FileText,
  History,
  Layers,
  LayoutDashboard,
  Package,
  ShieldAlert,
  StickyNote,
  UserCheck,
  Users,
} from "lucide-react";

export interface DashboardNavItem {
  label: string;
  path: string;
  icon: LucideIcon;
  section?: string;
}

export interface DashboardAdminNavItem extends DashboardNavItem {
  permission: "approveUsers" | "managePermissions" | "viewAudit";
}

export const dashboardNavItems: DashboardNavItem[] = [
  { label: "Dashboard", path: "/", icon: LayoutDashboard, section: "Principal" },
  { label: "Publicações", path: "/items", icon: Package, section: "Estoque" },
  { label: "Movimentações", path: "/movements", icon: History, section: "Estoque" },
  { label: "Organização", path: "/organization", icon: Layers, section: "Estoque" },
  { label: "Análise inteligente", path: "/inventory-analysis", icon: BarChart2, section: "Análise" },
  { label: "Relatórios", path: "/reports", icon: FileText, section: "Análise" },
  { label: "Anotações", path: "/notes", icon: StickyNote, section: "Principal" },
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
  if (pathname === "/organization" || pathname === "/categories" || pathname === "/locations")
    return "Estoque / Organização";
  if (pathname === "/movements") return "Movimentações / Livro de Registro";
  if (pathname === "/notes") return "Principal / Anotações";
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
