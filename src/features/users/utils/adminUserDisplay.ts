import { APP_ROLES } from "@/core/security";

import type { AppRole } from "../services/adminUsers.js";

export const ROLE_LABELS: Record<AppRole, string> = {
  VIEWER: "Visualizador",
  USER: "Colaborador",
  MODERATOR: "Moderador",
  ADMIN: "Administrador",
  SUPER_ADMIN: "Super admin",
};

export const ROLE_OPTIONS: AppRole[] = [...APP_ROLES];

export function getUserInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0] || "")
      .join("")
      .toUpperCase() || "?"
  );
}

export function formatLastAccess(value: string | null): string {
  return value ? new Date(value).toLocaleString("pt-BR") : "Nunca";
}
