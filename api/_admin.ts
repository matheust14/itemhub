import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth, type DecodedIdToken, type UserRecord } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

export type AppRole = "VIEWER" | "USER" | "MODERATOR" | "ADMIN" | "SUPER_ADMIN";

const ADMIN_ROLES: AppRole[] = ["ADMIN", "SUPER_ADMIN"];
const ROLES: AppRole[] = ["VIEWER", "USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"];

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

function getAdminApp() {
  const existing = getApps()[0];
  if (existing) return existing;

  const serviceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!serviceAccount) {
    throw new ApiError(500, "A administração do Firebase não está configurada.");
  }

  try {
    return initializeApp({ credential: cert(JSON.parse(serviceAccount)) });
  } catch (error) {
    console.error("Configuração da service account Firebase inválida.", error);
    throw new ApiError(500, "A administração do Firebase não está configurada corretamente.");
  }
}

export function getAdminServices() {
  const app = getAdminApp();
  return { auth: getAuth(app), db: getFirestore(app) };
}

export function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

export async function requireAdmin(request: Request): Promise<DecodedIdToken> {
  if (request.method !== "POST") throw new ApiError(405, "Método não permitido.");
  const authorization = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) throw new ApiError(401, "Sessão não autorizada.");

  const { auth } = getAdminServices();
  let token: DecodedIdToken;
  try {
    token = await auth.verifyIdToken(match[1], true);
  } catch {
    throw new ApiError(401, "Sua sessão expirou. Entre novamente.");
  }

  if (token.email_verified !== true || token.blocked === true || token.approved !== true) {
    throw new ApiError(403, "Sua conta não está autorizada a executar esta ação.");
  }
  const role = String(token.role || "USER").toUpperCase() as AppRole;
  if (!ADMIN_ROLES.includes(role)) throw new ApiError(403, "Somente administradores podem executar esta ação.");
  const { db } = getAdminServices();
  const profile = await db.collection("users").doc(token.uid).get();
  if (profile.exists && (profile.data()?.active === false || profile.data()?.status === "BLOCKED")) {
    throw new ApiError(403, "Sua conta de administrador está bloqueada.");
  }
  return token;
}

export async function requireVerifiedUser(request: Request): Promise<DecodedIdToken> {
  if (request.method !== "POST") throw new ApiError(405, "Método não permitido.");
  const authorization = request.headers.get("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  if (!match) throw new ApiError(401, "Sessão não autorizada.");

  const { auth } = getAdminServices();
  let token: DecodedIdToken;
  try {
    token = await auth.verifyIdToken(match[1], true);
  } catch {
    throw new ApiError(401, "Sua sessão expirou. Entre novamente.");
  }
  if (token.email_verified !== true || token.blocked === true) {
    throw new ApiError(403, "Confirme seu e-mail e verifique se sua conta está ativa.");
  }
  return token;
}

export async function parseRequestBody(request: Request): Promise<Record<string, unknown>> {
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 10_000) throw new ApiError(413, "A solicitação excede o limite permitido.");
  try {
    const body: unknown = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new ApiError(400, "Corpo da solicitação inválido.");
    }
    return body as Record<string, unknown>;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, "Corpo da solicitação inválido.");
  }
}

export function roleFromUser(user: UserRecord, profileRole?: unknown): AppRole {
  const role = String(user.customClaims?.role || profileRole || "USER").toUpperCase();
  return ROLES.includes(role as AppRole) ? role as AppRole : "USER";
}

export function isAppRole(role: string): role is AppRole {
  return ROLES.includes(role as AppRole);
}

export function isAdminRole(role: AppRole): boolean {
  return ADMIN_ROLES.includes(role);
}

export function actorName(token: DecodedIdToken): string {
  return String(token.name || token.email || "Administrador").slice(0, 160);
}

export function handleApiError(error: unknown): Response {
  if (error instanceof ApiError) return jsonResponse(error.status, { error: error.message });
  console.error("Falha na API de administração do ItemHub.", error);
  return jsonResponse(500, { error: "Não foi possível concluir a operação. Tente novamente." });
}

export const auditTimestamp = () => FieldValue.serverTimestamp();
