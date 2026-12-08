import React from "react";
import { usePermission } from "./usePermission.js";
import type { PermissionAction } from "./permissions.js";

interface RequirePermissionProps {
  action: PermissionAction;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const RequirePermission: React.FC<RequirePermissionProps> = ({
  action,
  children,
  fallback = null
}) => {
  const allowed = usePermission(action);
  return allowed ? <>{children}</> : <>{fallback}</>;
};
