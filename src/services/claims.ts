import type { User } from "firebase/auth";

export interface UserClaims {
  role: string;
  admin: boolean;
  blocked: boolean;
  approved: boolean;
}

export const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"];
export const EDITOR_ROLES = ["USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"];

/**
 * Lê o papel do usuário nos custom claims do ID token do Firebase.
 * Os claims são definidos com `npm run admin:promote` (scripts/set-admin.mjs).
 */
export async function getUserClaims(user: User, forceRefresh = false): Promise<UserClaims> {
  const token = await user.getIdTokenResult(forceRefresh);
  const role = typeof token.claims.role === "string" ? token.claims.role.toUpperCase() : "USER";
  return {
    role,
    admin: token.claims.admin === true && ADMIN_ROLES.includes(role),
    blocked: token.claims.blocked === true,
    approved: token.claims.approved === true
  };
}
