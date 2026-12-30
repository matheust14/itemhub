import assert from "node:assert/strict";
import { generateKeyPairSync, randomUUID, sign } from "node:crypto";
import test from "node:test";

import handler from "../api/estoque/analise-ia.js";
import { parseStockAnalysisResponse } from "../api/_lib/stock-analysis-validation.js";
import { calculateStockIndicators } from "../api/_lib/stock-indicators.js";

const PROJECT_ID = "inventory-analysis-test";

function itemDocument(id, name, quantity, minimum, category = "Geral") {
  return {
    name: `projects/${PROJECT_ID}/databases/(default)/documents/items/${id}`,
    fields: {
      nome: { stringValue: name },
      code: { stringValue: id },
      quantidade: { integerValue: String(quantity) },
      quantidadeMinima: { integerValue: String(minimum) },
      unidade: { stringValue: "un" },
      status: { stringValue: "DISPONIVEL" },
      categoria: { stringValue: category },
      categoriaId: { stringValue: category.toLowerCase() },
      criadoEm: { timestampValue: "2025-01-01T00:00:00.000Z" },
    },
  };
}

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

function createFixture() {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const kid = randomUUID();
  const uid = `user-${randomUUID()}`;
  const certificate = publicKey.export({ type: "spki", format: "pem" });
  const now = Math.floor(Date.now() / 1_000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({
      iss: `https://securetoken.google.com/${PROJECT_ID}`,
      aud: PROJECT_ID,
      sub: uid,
      iat: now,
      exp: now + 3_600,
      email_verified: true,
      approved: true,
      blocked: false,
    })
  ).toString("base64url");
  const signedData = `${header}.${payload}`;
  const signature = sign("RSA-SHA256", Buffer.from(signedData), privateKey).toString("base64url");
  return { uid, token: `${signedData}.${signature}`, kid, certificate };
}

function makeRequest(method, token, body, ip = "198.51.100.91") {
  return {
    method,
    headers: {
      authorization: token ? `Bearer ${token}` : undefined,
      "x-real-ip": ip,
    },
    body,
  };
}

function aiResult(summary = "Há publicações que precisam de atenção.") {
  return {
    resumoGeral: summary,
    nivelRisco: "alto",
    alertasPrioritarios: [],
    sugestoesReposicao: [],
    padroesIdentificados: [],
    riscos: [],
    recomendacoes: ["Revisar as publicações esgotadas."],
  };
}

test("calcula totais, situações, percentuais, criticidade e distribuição por categoria", () => {
  const documents = [
    itemDocument("out", "Esgotada", 0, 4, "História"),
    itemDocument("alert", "Em alerta", 2, 5, "História"),
    itemDocument("normal", "Normal", 8, 2, "Ciência"),
  ];
  const result = calculateStockIndicators(documents, new Map(), Date.parse("2026-01-01T00:00:00Z"));

  assert.equal(result.indicadores.totalPublicacoes, 3);
  assert.equal(result.indicadores.totalExemplares, 10);
  assert.equal(result.indicadores.exemplaresDisponiveis, 10);
  assert.deepEqual(
    [result.indicadores.esgotadas, result.indicadores.emAlerta, result.indicadores.normal],
    [1, 1, 1]
  );
  assert.deepEqual(
    [result.indicadores.percentuais.esgotadas, result.indicadores.percentuais.emAlerta],
    [33.3, 33.3]
  );
  assert.equal(result.top10Criticas[0].publicacao, "Esgotada");
  assert.deepEqual(
    result.indicadores.distribuicaoCategorias.find((entry) => entry.categoria === "História"),
    {
      categoria: "História",
      publicacoes: 2,
      exemplares: 2,
    }
  );
  assert.equal(result.publicacoesCriticas.length, 2);
});

test("parses fenced JSON and rejects malformed model output", () => {
  const parsed = parseStockAnalysisResponse(`\`\`\`json\n${JSON.stringify(aiResult())}\n\`\`\``);
  assert.equal(parsed.nivelRisco, "alto");
  assert.throws(() => parseStockAnalysisResponse("not json"), /invalid_ai_response/);
  assert.throws(
    () => parseStockAnalysisResponse(JSON.stringify({ ...aiResult(), unexpected: true })),
    /invalid_ai_response/
  );
});

test("authorizes the live profile, calculates the stock, retries invalid Gemini JSON and caches the result", async () => {
  const previousFetch = globalThis.fetch;
  const previousProjectId = process.env.FIREBASE_PROJECT_ID;
  const previousApiKey = process.env.GEMINI_API_KEY;
  const previousModel = process.env.GEMINI_MODEL;
  process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "retired-gemini-model";
  const fixture = createFixture();
  const geminiBodies = [];
  const requestedModels = [];
  let geminiRequests = 0;
  let validModelRequests = 0;
  let geminiFailureStatus = 0;
  globalThis.fetch = async (url, init = {}) => {
    const urlString = String(url);
    if (urlString.includes("securetoken@system.gserviceaccount.com")) {
      return new Response(JSON.stringify({ [fixture.kid]: fixture.certificate }), {
        status: 200,
        headers: { "cache-control": "public, max-age=3600" },
      });
    }
    if (urlString.includes(`/documents/users/${fixture.uid}`)) {
      assert.equal(init.headers.Authorization, `Bearer ${fixture.token}`);
      return Response.json({
        fields: {
          role: { stringValue: "VIEWER" },
          status: { stringValue: "APPROVED" },
          active: { booleanValue: true },
          removido: { booleanValue: false },
        },
      });
    }
    if (urlString.includes("/documents/items")) {
      return Response.json({
        documents: [
          itemDocument("out", "Publicação esgotada", 0, 4),
          itemDocument("normal", "Publicação normal", 8, 2),
        ],
      });
    }
    if (urlString.includes("/documents/stockMovements")) return Response.json({ documents: [] });
    if (urlString.includes("generativelanguage.googleapis.com")) {
      geminiRequests += 1;
      geminiBodies.push(JSON.parse(init.body));
      const modelName = /models\/([^:]+):/.exec(urlString)?.[1];
      requestedModels.push(modelName);
      if (modelName === "retired-gemini-model") {
        return Response.json(
          { error: { code: 404, message: "Model not found", status: "NOT_FOUND" } },
          { status: 404 }
        );
      }
      if (geminiFailureStatus) {
        return Response.json(
          {
            error: {
              code: geminiFailureStatus,
              message: "Gemini request denied",
              status: "PERMISSION_DENIED",
            },
          },
          { status: geminiFailureStatus }
        );
      }
      validModelRequests += 1;
      const text = validModelRequests === 1 ? "resposta inválida" : JSON.stringify(aiResult());
      return Response.json({
        candidates: [{ content: { parts: [{ text }] } }],
      });
    }
    throw new Error(`Unexpected request: ${urlString}`);
  };

  try {
    const getResponse = createResponse();
    await handler(makeRequest("GET", fixture.token), getResponse);
    assert.equal(getResponse.statusCode, 200);
    assert.equal(getResponse.body.indicadores.totalPublicacoes, 2);
    assert.equal(getResponse.body.analiseIA, null);
    assert.equal(geminiRequests, 0);

    const postResponse = createResponse();
    await handler(makeRequest("POST", fixture.token, {}), postResponse);
    assert.equal(postResponse.statusCode, 200);
    assert.equal(postResponse.body.analiseIA.resumoGeral, "Há publicações que precisam de atenção.");
    assert.equal(geminiRequests, 3);
    assert.deepEqual(requestedModels.slice(0, 3), [
      "retired-gemini-model",
      "gemini-3.5-flash-lite",
      "gemini-3.5-flash-lite",
    ]);
    assert.match(geminiBodies[0].contents[0].parts[0].text, /Publicação esgotada/);
    assert.doesNotMatch(geminiBodies[0].contents[0].parts[0].text, /projects\/|user-/);

    const cachedResponse = createResponse();
    await handler(makeRequest("POST", fixture.token, {}), cachedResponse);
    assert.equal(cachedResponse.statusCode, 200);
    assert.equal(cachedResponse.body.cache, true);
    assert.equal(geminiRequests, 3);

    geminiFailureStatus = 403;
    const deniedGeminiResponse = createResponse();
    await handler(makeRequest("POST", fixture.token, { force: true }), deniedGeminiResponse);
    assert.equal(deniedGeminiResponse.statusCode, 503);
    assert.equal(deniedGeminiResponse.body.code, "gemini_access_denied");
    geminiFailureStatus = 0;

    for (let requestNumber = 0; requestNumber < 6; requestNumber += 1) {
      const allowedResponse = createResponse();
      await handler(makeRequest("GET", fixture.token), allowedResponse);
      assert.equal(allowedResponse.statusCode, 200);
    }
    const limitedResponse = createResponse();
    await handler(makeRequest("GET", fixture.token), limitedResponse);
    assert.equal(limitedResponse.statusCode, 429);
    assert.equal(limitedResponse.body.code, "rate_limited");
  } finally {
    globalThis.fetch = previousFetch;
    if (previousProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = previousProjectId;
    if (previousApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousApiKey;
    if (previousModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previousModel;
  }
});

test("responde perguntas de chat com o snapshot de estoque e valida o corpo", async () => {
  const previousFetch = globalThis.fetch;
  const previousProjectId = process.env.FIREBASE_PROJECT_ID;
  const previousApiKey = process.env.GEMINI_API_KEY;
  const previousModel = process.env.GEMINI_MODEL;
  process.env.FIREBASE_PROJECT_ID = PROJECT_ID;
  process.env.GEMINI_API_KEY = "test-key";
  delete process.env.GEMINI_MODEL;
  const fixture = createFixture();
  const geminiBodies = [];
  const jwSearchQueries = [];
  globalThis.fetch = async (url, init = {}) => {
    const urlString = String(url);
    if (urlString.includes("b.jw-cdn.org/tokens/jworg.jwt")) {
      return new Response("test-jwt", { status: 200 });
    }
    if (urlString.includes("b.jw-cdn.org/apis/search")) {
      const query = new URL(urlString).searchParams.get("q");
      jwSearchQueries.push(query);
      if (query?.includes("oração")) {
        return Response.json({
          results: [
            {
              type: "group",
              results: [
                {
                  type: "item",
                  subtype: "article",
                  title: "Oração",
                  snippet: "Deus ouve <strong>orações</strong> sinceras.",
                  links: { "jw.org": "https://www.jw.org/pt/ensaio/artigo-teste/" },
                  insight: { rank: 1 },
                },
              ],
            },
          ],
        });
      }
      return Response.json({ results: [] });
    }
    if (urlString.includes("jw.org/pt/ensaio/artigo-teste")) {
      return new Response(
        '<html><body><article id="article"><p>Deus ouve orações sinceras feitas segundo a vontade dele.</p></article></body></html>',
        { status: 200 }
      );
    }
    if (urlString.includes("securetoken@system.gserviceaccount.com")) {
      return new Response(JSON.stringify({ [fixture.kid]: fixture.certificate }), {
        status: 200,
        headers: { "cache-control": "public, max-age=3600" },
      });
    }
    if (urlString.includes(`/documents/users/${fixture.uid}`)) {
      return Response.json({
        fields: {
          role: { stringValue: "VIEWER" },
          status: { stringValue: "APPROVED" },
          active: { booleanValue: true },
          removido: { booleanValue: false },
        },
      });
    }
    if (urlString.includes("/documents/items")) {
      return Response.json({
        documents: [
          itemDocument("out", "Publicação esgotada", 0, 4),
          itemDocument("normal", "Publicação normal", 8, 2),
        ],
      });
    }
    if (urlString.includes("/documents/stockMovements")) return Response.json({ documents: [] });
    if (urlString.includes("generativelanguage.googleapis.com")) {
      geminiBodies.push(JSON.parse(init.body));
      return Response.json({
        candidates: [{ content: { parts: [{ text: "Há 1 publicação esgotada no estoque." }] } }],
      });
    }
    throw new Error(`Unexpected request: ${urlString}`);
  };

  const ip = "198.51.100.200";
  try {
    for (const body of [
      { prompt: 123 },
      { prompt: "oi", extra: true },
      { prompt: "oi", history: [{ role: "system", content: "x" }] },
      { prompt: "oi", history: "não-lista" },
    ]) {
      const invalid = createResponse();
      await handler(makeRequest("POST", fixture.token, body, ip), invalid);
      assert.equal(invalid.statusCode, 400);
    }
    assert.equal(geminiBodies.length, 0);

    const chatResponse = createResponse();
    await handler(
      makeRequest(
        "POST",
        fixture.token,
        {
          prompt: "Quantas publicações estão esgotadas?",
          history: [
            { role: "user", content: "Oi" },
            { role: "assistant", content: "Olá!" },
          ],
        },
        ip
      ),
      chatResponse
    );
    assert.equal(chatResponse.statusCode, 200);
    assert.equal(chatResponse.body.reply, "Há 1 publicação esgotada no estoque.");
    assert.equal(chatResponse.body.model, "gemini-3.5-flash-lite");

    const sentPrompt = geminiBodies.at(-1).contents[0].parts[0].text;
    assert.match(sentPrompt, /Quantas publicações estão esgotadas/);
    assert.match(sentPrompt, /Publicação esgotada/);
    assert.match(sentPrompt, /Usuário: Oi/);
    assert.match(sentPrompt, /Assistente: Olá!/);

    const jwChatResponse = createResponse();
    await handler(
      makeRequest("POST", fixture.token, { prompt: "O que a jw.org ensina sobre oração?" }, ip),
      jwChatResponse
    );
    assert.equal(jwChatResponse.statusCode, 200);
    const jwPrompt = geminiBodies.at(-1).contents[0].parts[0].text;
    assert.match(jwPrompt, /jw\.org\/pt\/ensaio\/artigo-teste/);
    assert.match(jwPrompt, /Deus ouve orações sinceras/);
    assert.deepEqual(jwSearchQueries, [
      "Quantas publicações estão esgotadas?",
      "O que a jw.org ensina sobre oração?",
    ]);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousProjectId === undefined) delete process.env.FIREBASE_PROJECT_ID;
    else process.env.FIREBASE_PROJECT_ID = previousProjectId;
    if (previousApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previousApiKey;
    if (previousModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = previousModel;
  }
});

test("returns safe errors for missing authentication and unsupported methods", async () => {
  const unauthenticated = createResponse();
  await handler(makeRequest("GET", ""), unauthenticated);
  assert.equal(unauthenticated.statusCode, 401);

  const unsupported = createResponse();
  await handler(makeRequest("PUT", ""), unsupported);
  assert.equal(unsupported.statusCode, 405);
  assert.equal(unsupported.headers?.Allow, "GET, POST");
});
