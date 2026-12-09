import assert from "node:assert/strict";
import test from "node:test";

import handler from "../api/ai/stock-analysis.js";

function createResponse() {
  const headers = {};
  return {
    headers,
    statusCode: 200,
    setHeader(name, value) {
      headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

function createRequest({ method = "POST", token = "test-token", body = { periodDays: 30 } } = {}) {
  return {
    method,
    headers: {
      authorization: token ? `Bearer ${token}` : undefined,
      "content-type": "application/json",
      "x-real-ip": "203.0.113.42",
      "x-firebase-appcheck": "app-check-test-token",
      "x-correlation-id": "correlation-test-id",
    },
    body,
  };
}

function jsonResponse(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers });
}

const dashboardData = {
  periodDays: 30,
  totalItems: 2,
  totalQuantity: 9,
  available: 2,
  lowStock: 0,
  unavailable: 0,
  statuses: { DISPONIVEL: 2 },
  categories: [{ name: "Livros", itemCount: 2, quantity: 9, categoryId: "private-id" }],
  movementTimeline: [{ date: "2026-12-01", ENTRADA: 2, SAIDA: 1, AJUSTE: 0, itemId: "private-id" }],
};

const geminiResponse = {
  candidates: [
    {
      content: {
        parts: [
          {
            text: JSON.stringify({
              summary: "Há dois títulos disponíveis no período.",
              observations: [
                { title: "Estoque", detail: "Os dois títulos estão disponíveis.", priority: "LOW" },
              ],
            }),
          },
        ],
      },
    },
  ],
};

test("rejects missing auth and unsupported periods before making requests", async () => {
  const unauthenticated = createResponse();
  await handler(createRequest({ token: "" }), unauthenticated);
  assert.equal(unauthenticated.statusCode, 401);

  const invalidPeriod = createResponse();
  await handler(createRequest({ body: { periodDays: 14 } }), invalidPeriod);
  assert.equal(invalidPeriod.statusCode, 400);
});

test("forwards auth to the protected dashboard and returns validated Gemini analysis", async () => {
  const previousFetch = globalThis.fetch;
  const previousApiKey = process.env.GEMINI_API_KEY;
  const previousBackendUrl = process.env.JAVA_API_BASE_URL;
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.JAVA_API_BASE_URL = "https://itemhub-api.example";
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), options });
    return requests.length === 1 ? jsonResponse(dashboardData) : jsonResponse(geminiResponse);
  };

  try {
    const response = createResponse();
    await handler(createRequest({ token: `valid-token-${crypto.randomUUID()}` }), response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.summary, "Há dois títulos disponíveis no período.");
    assert.equal(response.body.periodDays, 30);
    assert.equal(requests.length, 2);
    assert.match(requests[0].url, /\/api\/dashboard\?days=30$/);
    assert.equal(requests[0].options.headers.Authorization.startsWith("Bearer valid-token-"), true);
    assert.equal(requests[0].options.headers["X-Firebase-AppCheck"], "app-check-test-token");
    const prompt = JSON.parse(requests[1].options.body).contents[0].parts[0].text;
    assert.match(prompt, /Livros/);
    assert.doesNotMatch(prompt, /private-id/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousApiKey;
    if (previousBackendUrl === undefined) delete process.env.JAVA_API_BASE_URL;
    else process.env.JAVA_API_BASE_URL = previousBackendUrl;
  }
});

test("returns the backend authorization response without calling Gemini", async () => {
  const previousFetch = globalThis.fetch;
  const previousBackendUrl = process.env.JAVA_API_BASE_URL;
  process.env.JAVA_API_BASE_URL = "https://itemhub-api.example";
  let fetchCount = 0;
  globalThis.fetch = async () => {
    fetchCount += 1;
    return jsonResponse({ code: "forbidden", message: "Você não tem permissão." }, 403);
  };

  try {
    const response = createResponse();
    await handler(createRequest({ token: `forbidden-${crypto.randomUUID()}` }), response);
    assert.equal(response.statusCode, 403);
    assert.equal(response.body.message, "Você não tem permissão.");
    assert.equal(fetchCount, 1);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousBackendUrl === undefined) delete process.env.JAVA_API_BASE_URL;
    else process.env.JAVA_API_BASE_URL = previousBackendUrl;
  }
});

test("applies a per-token and per-IP request limit", async () => {
  const previousFetch = globalThis.fetch;
  const previousApiKey = process.env.GEMINI_API_KEY;
  const previousBackendUrl = process.env.JAVA_API_BASE_URL;
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.JAVA_API_BASE_URL = "https://itemhub-api.example";
  globalThis.fetch = async (url) =>
    String(url).includes("/api/dashboard") ? jsonResponse(dashboardData) : jsonResponse(geminiResponse);

  try {
    const token = `rate-limit-${crypto.randomUUID()}`;
    let response;
    for (let index = 0; index < 6; index += 1) {
      response = createResponse();
      await handler(createRequest({ token }), response);
    }
    assert.equal(response.statusCode, 429);
    assert.equal(response.headers["Retry-After"], "60");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousApiKey;
    if (previousBackendUrl === undefined) delete process.env.JAVA_API_BASE_URL;
    else process.env.JAVA_API_BASE_URL = previousBackendUrl;
  }
});
