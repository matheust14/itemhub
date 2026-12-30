// Catch-all de /api/*: por padrão executa a API de segurança embutida
// (_lib/security-api.js — Firebase Auth + Firestore via firebase-admin).
// Quando API_BACKEND=java, faz proxy para o backend Spring Boot no Cloud Run
// (_lib/javaProxy.js → JAVA_API_BASE_URL). As rotas estáticas (api/ai,
// api/estoque, api/csp-report) têm precedência sobre este catch-all.

import { handleApiRequest } from "./_lib/security-api.js";
import { proxyToJava } from "./_lib/javaProxy.js";

const MAX_BODY_BYTES = 1024 * 1024;

export const config = {
  api: {
    bodyParser: false,
  },
};

export const maxDuration = 60;

function useJavaBackend() {
  return (process.env.API_BACKEND || "").trim().toLowerCase() === "java";
}

async function readRawBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) {
      const error = new Error("payload_too_large");
      error.code = "payload_too_large";
      throw error;
    }
    chunks.push(chunk);
  }
  return chunks.length ? Buffer.concat(chunks).toString("utf8") : undefined;
}

function jsonError(res, status, code, message) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json({ code, message });
}

export default async function handler(req, res) {
  if (useJavaBackend()) {
    return proxyToJava(req, res);
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let rawBody;
  if (hasBody) {
    try {
      rawBody = await readRawBody(req);
    } catch (error) {
      if (error?.code === "payload_too_large") {
        return jsonError(res, 413, "payload_too_large", "O corpo da solicitação excede o limite permitido.");
      }
      throw error;
    }
  }

  const result = await handleApiRequest({
    method: req.method,
    url: req.url,
    query: req.query || {},
    headers: req.headers,
    body: rawBody,
    socket: req.socket,
  });

  res.statusCode = result.status;
  for (const [name, value] of Object.entries(result.headers)) {
    res.setHeader(name, value);
  }
  return res.status(result.status).send(result.body);
}
