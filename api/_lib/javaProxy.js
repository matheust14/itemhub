// Proxy same-origin para a API Java (Spring Boot) hospedada no Cloud Run.
// Usado apenas quando API_BACKEND=java; por padrão api/[...path].js executa a
// API embutida em _lib/security-api.js. Repassa método, path+query, corpo e
// cabeçalhos de autenticação para JAVA_API_BASE_URL (ou VITE_API_BASE_URL).

const MAX_BODY_BYTES = 1024 * 1024;
const UPSTREAM_TIMEOUT_MS = 25_000;

const FORWARD_REQUEST_HEADERS = [
  "authorization",
  "content-type",
  "accept",
  "x-firebase-appcheck",
  "x-correlation-id",
  "x-forwarded-for",
  "x-real-ip",
];

const FORWARD_RESPONSE_HEADERS = ["content-type", "retry-after", "x-correlation-id"];

function upstreamBaseUrl() {
  const raw = (process.env.JAVA_API_BASE_URL || process.env.VITE_API_BASE_URL || "").trim();
  const base = raw.replace(/\/+$/, "");
  return /^https?:\/\//i.test(base) ? base : "";
}

function jsonError(res, status, code, message) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  return res.status(status).json({ code, message });
}

async function readBody(req) {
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
  return chunks.length ? Buffer.concat(chunks) : undefined;
}

function buildUpstreamUrl(reqUrl, base) {
  const url = new URL(reqUrl, "http://localhost");
  let pathname = url.pathname;
  if (pathname === "/api") {
    pathname = "/";
  } else if (pathname.startsWith("/api/")) {
    pathname = pathname.slice(4);
  }
  const suffix = pathname === "/" ? "" : pathname;
  return `${base}/api${suffix}${url.search}`;
}

function buildUpstreamHeaders(req) {
  const headers = {};
  for (const name of FORWARD_REQUEST_HEADERS) {
    const value = req.headers[name];
    if (typeof value === "string" && value) headers[name] = value;
  }
  if (!headers["x-forwarded-for"]) {
    const clientIp = req.headers["x-real-ip"] || req.socket?.remoteAddress;
    if (clientIp) headers["x-forwarded-for"] = clientIp;
  }
  headers["x-forwarded-proto"] = "https";
  return headers;
}

export async function proxyToJava(req, res) {
  const base = upstreamBaseUrl();
  if (!base) {
    return jsonError(
      res,
      503,
      "backend_not_configured",
      "O serviço de segurança ainda não foi configurado no servidor."
    );
  }

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let body;
  if (hasBody) {
    try {
      body = await readBody(req);
    } catch (error) {
      if (error?.code === "payload_too_large") {
        return jsonError(res, 413, "payload_too_large", "O corpo da solicitação excede o limite permitido.");
      }
      throw error;
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  let upstream;
  try {
    upstream = await fetch(buildUpstreamUrl(req.url, base), {
      method: req.method,
      headers: buildUpstreamHeaders(req),
      body,
      signal: controller.signal,
      redirect: "manual",
      cache: "no-store",
    });
  } catch {
    return jsonError(
      res,
      502,
      "backend_unreachable",
      "Não foi possível conectar ao serviço. Verifique sua conexão e tente novamente."
    );
  } finally {
    clearTimeout(timeout);
  }

  const payload = Buffer.from(await upstream.arrayBuffer());
  for (const name of FORWARD_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) res.setHeader(name, value);
  }
  res.setHeader("Cache-Control", "no-store, max-age=0");
  return res.status(upstream.status).send(payload);
}
