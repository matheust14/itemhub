import { useCallback } from "react";

import { useAuth } from "@/hooks/useAuth.js";

import { can, type PermissionAction } from "./permissions.js";

export function usePermission(action: PermissionAction): boolean {
  const { role } = useAuth();
  return can(role, action);
}

export function useCan() {
  const { role } = useAuth();
  return useCallback((action: PermissionAction) => can(role, action), [role]);
}
