import type { User } from "firebase/auth";
import { can, normalizeRole } from "../permissions.js";

export interface UserClaims {
  role: string;
  admin: boolean;
  blocked: boolean;
  approved: boolean;
}

/**
 * Lê o papel do usuário nos custom claims do ID token do Firebase.
 * Os claims são definidos com `npm run admin:promote` (scripts/set-admin.mjs).
 */
export async function getUserClaims(user: User, forceRefresh = false): Promise<UserClaims> {
  const token = await user.getIdTokenResult(forceRefresh);
  const role = normalizeRole(token.claims.role || "USER");
  return {
    role,
    admin: token.claims.admin === true && can(role, "managePermissions"),
    blocked: token.claims.blocked === true,
    approved: token.claims.approved === true
  };
}

/**
 * Retorna o nome exato do ator conforme `actorName()` em `firestore.rules`:
 * `request.auth.token.get('name', request.auth.token.email)`.
 */
export async function getActorName(user: User): Promise<string> {
  const token = await user.getIdTokenResult();
  if (typeof token.claims.name === "string") return token.claims.name.slice(0, 160);
  if (typeof token.claims.email === "string") return token.claims.email.slice(0, 160);
  return (user.displayName || user.email || "Usuário desconhecido").slice(0, 160);
}
