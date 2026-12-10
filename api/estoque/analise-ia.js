import { createHash } from "node:crypto";

import { authorizeFirebaseUser } from "../_lib/firebase-identity.js";
import { generateGeminiStockAnalysis, generateGeminiStockChat } from "../_lib/gemini-stock-analysis.js";
import {
  bodyTooLarge,
  createRequestTimeout,
  createRateLimiter,
  getBearerToken,
  getClientIp,
  respond,
} from "../_lib/stock-analysis-common.js";
import { loadStockSnapshot } from "../_lib/stock-indicators.js";

const RATE_LIMIT = 10;
const RATE_WINDOW_MS = 60_000;
const ANALYSIS_CACHE_MS = 5 * 60_000;
const MAX_RATE_ENTRIES = 5_000;
const MAX_CACHE_ENTRIES = 500;
const MAX_BODY_BYTES = 32 * 1024;
const MAX_PROMPT_LENGTH = 2_000;
const MAX_HISTORY_MESSAGES = 12;
const MAX_HISTORY_CONTENT_LENGTH = 2_000;
const analysisCache = new Map();
const isRateLimited = createRateLimiter({
  limit: RATE_LIMIT,
  windowMs: RATE_WINDOW_MS,
  maxEntries: MAX_RATE_ENTRIES,
});

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "32kb",
    },
  },
};

export const maxDuration = 45;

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

function saveCachedAnalysis(key, analysis, model, now = Date.now()) {
  if (analysisCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = analysisCache.keys().next().value;
    if (oldestKey) analysisCache.delete(oldestKey);
  }
  const entry = {
    analysis,
    model,
    generatedAt: new Date(now).toISOString(),
    expiresAt: now + ANALYSIS_CACHE_MS,
  };
  analysisCache.set(key, entry);
  return entry;
}

function parseChatRequest(body) {
  const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
  if (!prompt || prompt.length > MAX_PROMPT_LENGTH) return null;

  const history = [];
  if (body.history !== undefined) {
    if (!Array.isArray(body.history) || body.history.length > MAX_HISTORY_MESSAGES) return null;
    for (const entry of body.history) {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return null;
      const role = entry.role === "user" || entry.role === "assistant" ? entry.role : null;
      const content = typeof entry.content === "string" ? entry.content.trim() : "";
      if (!role || !content || content.length > MAX_HISTORY_CONTENT_LENGTH) return null;
      history.push({ role, content });
    }
  }
  return { prompt, history };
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

  let chatRequest = null;
  if (req.method === "POST") {
    const body = req.body ?? {};
    if (
      bodyTooLarge(body, MAX_BODY_BYTES) ||
      !body ||
      typeof body !== "object" ||
      Array.isArray(body) ||
      Object.keys(body).some((key) => !["force", "prompt", "history"].includes(key)) ||
      (body.force !== undefined && typeof body.force !== "boolean")
    ) {
      return respond(res, 400, { code: "invalid_request", message: "Solicitação inválida." });
    }
    if (body.prompt !== undefined || body.history !== undefined) {
      chatRequest = parseChatRequest(body);
      if (!chatRequest) {
        return respond(res, 400, { code: "invalid_request", message: "Solicitação inválida." });
      }
    }
  }

  const token = getBearerToken(req);
  if (!token) {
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

  const requestTimeout = createRequestTimeout(30_000);
  const signal = requestTimeout.signal;
  try {
    const { projectId } = await authorizeFirebaseUser(token, { signal });
    const snapshot = await loadStockSnapshot({ projectId, token, signal });

    if (chatRequest) {
      const { reply, model } = await generateGeminiStockChat({
        snapshot,
        prompt: chatRequest.prompt,
        history: chatRequest.history,
        signal,
      });
      return respond(res, 200, { reply, model, generatedAt: new Date().toISOString() });
    }

    const key = inventoryCacheKey(projectId, snapshot);
    const cached = getCachedAnalysis(key);

    if (req.method === "GET") {
      return respond(res, 200, {
        ...snapshot,
        analiseIA: cached?.analysis || null,
        analiseGeradaEm: cached?.generatedAt || null,
        analiseModelo: cached?.model || null,
      });
    }

    if (cached && req.body?.force !== true) {
      return respond(res, 200, {
        ...snapshot,
        analiseIA: cached.analysis,
        analiseGeradaEm: cached.generatedAt,
        analiseModelo: cached.model,
        cache: true,
      });
    }

    const { analysis, model } = await generateGeminiStockAnalysis({
      indicators: snapshot.indicadores,
      criticalPublications: snapshot.publicacoesCriticas,
      signal,
    });
    const saved = saveCachedAnalysis(key, analysis, model);
    return respond(res, 200, {
      ...snapshot,
      analiseIA: saved.analysis,
      analiseGeradaEm: saved.generatedAt,
      analiseModelo: saved.model,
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
    requestTimeout.clear();
  }
}
