import { createHash } from "node:crypto";

import { authorizeFirebaseUser } from "../_lib/firebase-identity.js";
import { generateGeminiStockAnalysis } from "../_lib/gemini-stock-analysis.js";
import { loadStockSnapshot } from "../_lib/stock-indicators.js";

const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
const ANALYSIS_CACHE_MS = 5 * 60_000;
const MAX_RATE_ENTRIES = 5_000;
const MAX_CACHE_ENTRIES = 500;
const MAX_BODY_BYTES = 1_024;
const rateWindows = new Map();
const analysisCache = new Map();

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "1kb",
    },
  },
};

export const maxDuration = 45;

function respond(res, status, body, headers = {}) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  for (const [name, value] of Object.entries(headers)) {
    res.setHeader(name, value);
  }
  return res.status(status).json(body);
}

function getClientIp(req) {
  const directIp = req.headers["x-real-ip"];
  if (typeof directIp === "string" && directIp.trim()) return directIp.trim();
  const forwardedIp = req.headers["x-forwarded-for"];
  if (typeof forwardedIp === "string" && forwardedIp.trim()) return forwardedIp.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

function isRateLimited(ip, now = Date.now()) {
  for (const [key, window] of rateWindows) {
    if (now - window.startedAt >= RATE_WINDOW_MS) rateWindows.delete(key);
  }
  if (rateWindows.size >= MAX_RATE_ENTRIES) {
    const oldestKey = rateWindows.keys().next().value;
    if (oldestKey) rateWindows.delete(oldestKey);
  }

  const window = rateWindows.get(ip);
  if (!window || now - window.startedAt >= RATE_WINDOW_MS) {
    rateWindows.set(ip, { startedAt: now, count: 1 });
    return false;
  }
  window.count += 1;
  return window.count > RATE_LIMIT;
}

function inventoryCacheKey(projectId, snapshot) {
  const digest = createHash("sha256")
    .update(JSON.stringify({ indicators: snapshot.indicadores, critical: snapshot.publicacoesCriticas }))
    .digest("hex");
  return `${projectId}:${digest}`;
}

function getCachedAnalysis(key, now = Date.now()) {
  const entry = analysisCache.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    analysisCache.delete(key);
    return null;
  }
  return entry;
}

function saveCachedAnalysis(key, analysis, now = Date.now()) {
  if (analysisCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = analysisCache.keys().next().value;
    if (oldestKey) analysisCache.delete(oldestKey);
  }
  const entry = { analysis, generatedAt: new Date(now).toISOString(), expiresAt: now + ANALYSIS_CACHE_MS };
  analysisCache.set(key, entry);
  return entry;
}

function requestError(error) {
  if (error.code === "access_denied") {
    return {
      status: 403,
      code: "access_denied",
      message: "Sua conta não está aprovada para acessar esta análise.",
    };
  }
  if (error.code === "invalid_identity_token") {
    return {
      status: 401,
      code: "unauthenticated",
      message: "Sua sessão expirou. Entre novamente para continuar.",
    };
  }
  if (error.code === "firebase_not_configured") {
    return {
      status: 503,
      code: error.code,
      message: "A autenticação da análise ainda não está configurada.",
    };
  }
  if (error.code === "inventory_limit_exceeded" || error.code === "movement_limit_exceeded") {
    return {
      status: 422,
      code: error.code,
      message: "O inventário excede o limite de análise automática. Reduza o volume ou tente novamente.",
    };
  }
  if (error.code === "invalid_inventory_data") {
    return {
      status: 502,
      code: error.code,
      message: "Há dados de estoque inválidos no Firestore; revise os registros antes de gerar a análise.",
    };
  }
  if (error.code === "gemini_not_configured") {
    return {
      status: 503,
      code: error.code,
      message: "A chave da análise Gemini ainda não está configurada no servidor.",
    };
  }
  if (error.code === "invalid_ai_response") {
    return {
      status: 502,
      code: error.code,
      message: "O Gemini retornou uma análise inválida após uma nova tentativa. Tente novamente.",
    };
  }
  if (error.status === 429 || error.code === "gemini_rate_limited") {
    return {
      status: 429,
      code: "gemini_rate_limited",
      message: "O limite do serviço de IA foi atingido. Aguarde um pouco e tente novamente.",
    };
  }
  if (error.status === 401 || error.status === 403) {
    return {
      status: 503,
      code: "gemini_access_denied",
      message:
        "O Gemini recusou a chave ou o projeto configurado. Confira GEMINI_API_KEY, o acesso à Gemini API, as restrições da chave e a quota do projeto.",
    };
  }
  if (error.status === 404) {
    return {
      status: 503,
      code: "gemini_model_unavailable",
      message:
        "O modelo Gemini configurado e o modelo reserva não estão disponíveis para esta chave. Confira se a Gemini API está habilitada e se a chave tem acesso ao modelo gemini-3.5-flash-lite.",
    };
  }
  if (error.status === 400) {
    return {
      status: 502,
      code: "gemini_request_rejected",
      message:
        "O Gemini rejeitou o formato da solicitação. Confira se o modelo configurado aceita geração de JSON.",
    };
  }
  if (error.status >= 500) {
    return {
      status: 503,
      code: "gemini_unavailable",
      message: "O serviço Gemini está temporariamente indisponível. Tente novamente mais tarde.",
    };
  }
  if (error.code === "firestore_unavailable" || error.code === "identity_provider_unavailable") {
    return {
      status: 503,
      code: "inventory_unavailable",
      message: "Não foi possível consultar os dados de estoque. Tente novamente mais tarde.",
    };
  }
  if (error.name === "TimeoutError" || error.name === "AbortError" || error.cause?.name === "TimeoutError") {
    return {
      status: 504,
      code: "analysis_timeout",
      message: "A análise excedeu o tempo limite de 30 segundos. Tente novamente.",
    };
  }
  return {
    status: 502,
    code: "analysis_unavailable",
    message: "Não foi possível gerar a análise agora. Tente novamente mais tarde.",
  };
}

export default async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return respond(res, 405, { code: "method_not_allowed", message: "Use GET ou POST." });
  }

  if (req.method === "POST") {
    const body = req.body ?? {};
    if (
      Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES ||
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => key !== "force") ||
      (body.force !== undefined && typeof body.force !== "boolean")
    ) {
      return respond(res, 400, { code: "invalid_request", message: "Solicitação inválida." });
    }
  }

  const authorization = req.headers.authorization;
  if (typeof authorization !== "string" || !/^Bearer\s+\S+$/i.test(authorization)) {
    return respond(res, 401, { code: "unauthenticated", message: "Entre novamente para continuar." });
  }

  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return respond(
      res,
      429,
      { code: "rate_limited", message: "Limite de 10 consultas por minuto. Aguarde e tente novamente." },
      { "Retry-After": "60" }
    );
  }

  const timeoutController = new AbortController();
  const timeout = setTimeout(
    () => timeoutController.abort(new DOMException("Request timed out", "TimeoutError")),
    30_000
  );
  timeout.unref?.();
  const signal = timeoutController.signal;
  try {
    const token = authorization.replace(/^Bearer\s+/i, "");
    const { projectId } = await authorizeFirebaseUser(token, { signal });
    const snapshot = await loadStockSnapshot({ projectId, token, signal });
    const key = inventoryCacheKey(projectId, snapshot);
    const cached = getCachedAnalysis(key);

    if (req.method === "GET") {
      return respond(res, 200, {
        ...snapshot,
        analiseIA: cached?.analysis || null,
        analiseGeradaEm: cached?.generatedAt || null,
      });
    }

    if (cached && req.body?.force !== true) {
      return respond(res, 200, {
        ...snapshot,
        analiseIA: cached.analysis,
        analiseGeradaEm: cached.generatedAt,
        cache: true,
      });
    }

    const analysis = await generateGeminiStockAnalysis({
      indicators: snapshot.indicadores,
      criticalPublications: snapshot.publicacoesCriticas,
      signal,
    });
    const saved = saveCachedAnalysis(key, analysis);
    return respond(res, 200, {
      ...snapshot,
      analiseIA: saved.analysis,
      analiseGeradaEm: saved.generatedAt,
      cache: false,
    });
  } catch (error) {
    const failure = requestError(error);
    if (failure.status >= 500) {
      console.error(
        JSON.stringify({
          event: "inventory_ai_analysis_failed",
          code: failure.code,
          errorType: error instanceof Error ? error.name : "UnknownError",
          providerStatus: Number.isInteger(error?.status) ? error.status : undefined,
        })
      );
    }
    return respond(res, failure.status, { code: failure.code, message: failure.message });
  } finally {
    clearTimeout(timeout);
  }
}
