import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import test from "node:test";

import handler from "../api/ai/stock-analysis.js";

const PROJECT_ID = "itemhub-test";
const dashboardMetrics = {
  totalItems: 2,
  totalQuantity: 9,
  available: 2,
  lowStock: 0,
  unavailable: 0,
  statuses: { DISPONIVEL: 2 },
  categories: [{ name: "Livros", itemCount: 2, quantity: 9 }],
  movementTimeline: [{ date: "2026-12-01", ENTRADA: 2, SAIDA: 1, AJUSTE: 0 }],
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

function createRequest({
  method = "POST",
  token,
  body = { periodDays: 30, metrics: dashboardMetrics },
} = {}) {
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

function createFirebaseFixture(claimOverrides = {}, profileFields = {}) {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const kid = randomUUID();
  const uid = `user-${randomUUID()}`;
  const certificate = publicKey.export({ type: "spki", format: "pem" });
  const now = Math.floor(Date.now() / 1_000);
  const claims = {
    iss: `https://securetoken.google.com/${PROJECT_ID}`,
    aud: PROJECT_ID,
    sub: uid,
    iat: now,
    exp: now + 3_600,
    email_verified: true,
    approved: true,
    blocked: false,
    ...claimOverrides,
  };
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid })).toString("base64url");
  const payload = Buffer.from(JSON.stringify(claims)).toString("base64url");
  const signedData = `${header}.${payload}`;
  const signature = sign("RSA-SHA256", Buffer.from(signedData), privateKey).toString("base64url");
  const token = `${signedData}.${signature}`;
  const profile = {
    fields: {
      role: { stringValue: "VIEWER" },
      status: { stringValue: "APPROVED" },
      active: { booleanValue: true },
      removido: { booleanValue: false },
      ...profileFields,
    },
  };
  return { kid, uid, token, certificate, profile };
}

function mockFirebaseAndGemini(fixture, requests, options = {}) {
  globalThis.fetch = async (url, init = {}) => {
    const urlString = String(url);
    requests.push({ url: urlString, options: init });
    if (urlString.includes("/securetoken@system.gserviceaccount.com")) {
      return jsonResponse({ [fixture.kid]: fixture.certificate }, 200, {
        "cache-control": "public, max-age=3600",
      });
    }
    if (urlString.includes("/databases/(default)/documents/users/")) {
      if (init.headers?.Authorization !== `Bearer ${fixture.token}`) {
        return jsonResponse({ error: "missing user token" }, 401);
      }
      return jsonResponse(options.profile || fixture.profile);
    }
    if (urlString.includes("generativelanguage.googleapis.com")) {
      return jsonResponse(geminiResponse);
    }
    throw new Error(`Unexpected request: ${urlString}`);
  };
}

test("rejects missing auth, unsupported periods, and extra metric fields before network calls", async () => {
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error("No request should be made");
  };
  try {
    const unauthenticated = createResponse();
    await handler(createRequest({ token: "" }), unauthenticated);
    assert.equal(unauthenticated.statusCode, 401);

    const invalidPeriod = createResponse();
    await handler(
      createRequest({ token: "not-a-token", body: { periodDays: 14, metrics: dashboardMetrics } }),
      invalidPeriod
    );
    assert.equal(invalidPeriod.statusCode, 400);

    const malformedMetrics = createResponse();
    await handler(
      createRequest({
        token: "not-a-token",
        body: {
          periodDays: 30,
          metrics: {
            ...dashboardMetrics,
            categories: [{ ...dashboardMetrics.categories[0], privateId: "item-1" }],
          },
        },
      }),
      malformedMetrics
    );
    assert.equal(malformedMetrics.statusCode, 400);
    assert.equal(malformedMetrics.body.code, "invalid_metrics");
  } finally {
    globalThis.fetch = previousFetch;
  }
});

test("verifies the Firebase token and current profile before calling Gemini", async () => {
  const previousFetch = globalThis.fetch;
  const previousApiKey = process.env.GEMINI_API_KEY;
  const previousProjectId = process.env.VITE_FIREBASE_PROJECT_ID;
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.VITE_FIREBASE_PROJECT_ID = PROJECT_ID;
  const fixture = createFirebaseFixture();
  const requests = [];
  mockFirebaseAndGemini(fixture, requests);

  try {
    const response = createResponse();
    await handler(createRequest({ token: fixture.token }), response);

    assert.equal(response.statusCode, 200);
    assert.equal(response.body.summary, "Há dois títulos disponíveis no período.");
    assert.equal(response.body.periodDays, 30);
    assert.equal(requests.length, 3);
    assert.match(requests[0].url, /securetoken@system\.gserviceaccount\.com/);
    assert.match(requests[1].url, /\/documents\/users\//);
    assert.equal(requests[1].options.headers.Authorization, `Bearer ${fixture.token}`);
    assert.match(requests[2].url, /models\/gemini-3\.8-flash:generateContent$/);
    assert.equal(requests[2].options.headers["x-goog-api-key"], "test-gemini-key");
    const prompt = JSON.parse(requests[2].options.body).contents[0].parts[0].text;
    assert.match(prompt, /Livros/);
    assert.doesNotMatch(prompt, /privateId|item-1|user-/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousApiKey;
    if (previousProjectId === undefined) delete process.env.VITE_FIREBASE_PROJECT_ID;
    else process.env.VITE_FIREBASE_PROJECT_ID = previousProjectId;
  }
});

test("denies users whose live Firestore profile is pending and does not call Gemini", async () => {
  const previousFetch = globalThis.fetch;
  const previousProjectId = process.env.VITE_FIREBASE_PROJECT_ID;
  process.env.VITE_FIREBASE_PROJECT_ID = PROJECT_ID;
  const fixture = createFirebaseFixture({}, { status: { stringValue: "PENDING" } });
  const requests = [];
  mockFirebaseAndGemini(fixture, requests);

  try {
    const response = createResponse();
    await handler(createRequest({ token: fixture.token }), response);
    assert.equal(response.statusCode, 403);
    assert.equal(response.body.code, "access_denied");
    assert.equal(requests.length, 2);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousProjectId === undefined) delete process.env.VITE_FIREBASE_PROJECT_ID;
    else process.env.VITE_FIREBASE_PROJECT_ID = previousProjectId;
  }
});

test("enforces five Gemini requests per minute per approved user and IP", async () => {
  const previousFetch = globalThis.fetch;
  const previousApiKey = process.env.GEMINI_API_KEY;
  const previousProjectId = process.env.VITE_FIREBASE_PROJECT_ID;
  process.env.GEMINI_API_KEY = "test-gemini-key";
  process.env.VITE_FIREBASE_PROJECT_ID = PROJECT_ID;
  const fixture = createFirebaseFixture();
  const requests = [];
  mockFirebaseAndGemini(fixture, requests);

  try {
    let response;
    for (let index = 0; index < 6; index += 1) {
      response = createResponse();
      await handler(createRequest({ token: fixture.token }), response);
    }
    assert.equal(response.statusCode, 429);
    assert.equal(response.headers["Retry-After"], "60");
    assert.equal(requests.filter(({ url }) => url.includes("generativelanguage.googleapis.com")).length, 5);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousApiKey;
    if (previousProjectId === undefined) delete process.env.VITE_FIREBASE_PROJECT_ID;
    else process.env.VITE_FIREBASE_PROJECT_ID = previousProjectId;
  }
});
