import { getToken } from "firebase/app-check";

import { appCheck, auth } from "@/core/firebase";

const configuredOrigin = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

async function authenticatedHeaders(init: RequestInit): Promise<Headers> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sua sessão expirou. Entre novamente para continuar.");
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  headers.set("X-Correlation-Id", crypto.randomUUID());
  if (appCheck) {
    try {
      const appCheckToken = await getToken(appCheck, false);
      headers.set("X-Firebase-AppCheck", appCheckToken.token);
    } catch (error) {
      console.warn("Não foi possível obter o token do App Check; a API pode rejeitar a solicitação.", error);
    }
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return headers;
}

async function parseResponse<T>(response: Response): Promise<T> {
  const responseText = await response.text();
  let payload: unknown = null;
  if (responseText) {
    try {
      payload = JSON.parse(responseText) as unknown;
    } catch {
      if (response.ok) {
        throw new Error("O serviço respondeu em um formato inválido.");
      }
    }
  }

  if (!response.ok) {
    const body =
      payload && typeof payload === "object" ? (payload as { message?: unknown; error?: unknown }) : {};
    const retryAfter = response.headers.get("Retry-After");
    const message =
      typeof body.message === "string" ? body.message : typeof body.error === "string" ? body.error : "";
    if (response.status === 401) {
      throw new Error(message || "Sua sessão expirou. Entre novamente para continuar.");
    }
    if (response.status === 403) {
      throw new Error(message || "Você não tem permissão para realizar esta operação.");
    }
    if (response.status === 429) {
      throw new Error(
        message || `Muitas solicitações. Aguarde ${retryAfter || "um pouco"} e tente novamente.`
      );
    }
    throw new Error(message || "Não foi possível concluir a operação. Tente novamente.");
  }
  return payload as T;
}

export async function backendRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = await authenticatedHeaders(init);
  // Em produção, /api/* é atendido por funções Vercel que fazem proxy same-origin
  // para o backend Java (api/[...path].js). Isso evita CORS e a inclusão do domínio
  // do Cloud Run no connect-src do CSP. Em dev, fala direto com o Spring Boot.
  const origin = import.meta.env.DEV ? configuredOrigin || "http://localhost:8080" : "";
  let response: Response;
  try {
    response = await fetch(`${origin}${path}`, { ...init, headers });
  } catch {
    throw new Error("Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente.");
  }
  return parseResponse(response);
}

export async function vercelRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = await authenticatedHeaders(init);
  return parseResponse(await fetch(path, { ...init, headers }));
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value);
}
