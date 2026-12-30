const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

export function createError(code, status) {
  const error = Object.assign(new Error(code), { code });
  if (Number.isInteger(status)) error.status = status;
  return error;
}

export function respond(res, status, body, headers = {}) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  for (const [name, value] of Object.entries(headers)) {
    res.setHeader(name, value);
  }
  return res.status(status).json(body);
}

export function bodyTooLarge(body, maxBytes) {
  return Buffer.byteLength(JSON.stringify(body ?? {}), "utf8") > maxBytes;
}

export function getBearerToken(req) {
  const authorization = req.headers.authorization;
  return typeof authorization === "string" && /^Bearer\s+\S+$/i.test(authorization)
    ? authorization.replace(/^Bearer\s+/i, "")
    : null;
}

export function getClientIp(req) {
  const directIp = req.headers["x-real-ip"];
  if (typeof directIp === "string" && directIp.trim()) return directIp.trim();
  const forwardedIp = req.headers["x-forwarded-for"];
  if (typeof forwardedIp === "string" && forwardedIp.trim()) return forwardedIp.split(",")[0].trim();
  return req.socket?.remoteAddress || "unknown";
}

export function createRateLimiter({ limit, windowMs, maxEntries }) {
  const windows = new Map();
  return (key, now = Date.now()) => {
    for (const [entryKey, window] of windows) {
      if (now - window.startedAt >= windowMs) windows.delete(entryKey);
    }
    if (windows.size >= maxEntries) {
      const oldestKey = windows.keys().next().value;
      if (oldestKey) windows.delete(oldestKey);
    }

    const window = windows.get(key);
    if (!window || now - window.startedAt >= windowMs) {
      windows.set(key, { startedAt: now, count: 1 });
      return false;
    }
    window.count += 1;
    return window.count > limit;
  };
}

export function createRequestTimeout(milliseconds) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(new DOMException("Request timed out", "TimeoutError")),
    milliseconds
  );
  timeout.unref?.();
  return {
    signal: controller.signal,
    clear: () => clearTimeout(timeout),
  };
}

export async function requestGeminiText({
  apiKey,
  model,
  prompt,
  systemInstruction,
  generationConfig,
  tools,
  signal,
}) {
  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig,
  };
  if (systemInstruction) {
    requestBody.systemInstruction = { parts: [{ text: systemInstruction }] };
  }
  if (Array.isArray(tools) && tools.length > 0) {
    requestBody.tools = tools;
  }

  const response = await fetch(`${GEMINI_BASE_URL}/models/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify(requestBody),
    signal,
  });
  if (!response.ok) throw createError("gemini_request_failed", response.status);

  let body;
  try {
    body = await response.json();
  } catch {
    throw createError("invalid_ai_response");
  }
  const text = body?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== "string" || !text.trim()) throw createError("invalid_ai_response");
  return text;
}
