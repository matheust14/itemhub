const JW_CDN_BASE = "https://b.jw-cdn.org";
const JW_ORG_REFERER = "https://www.jw.org/";
const SEARCH_LANGUAGE = "T";
const SEARCH_FILTER = "all";
const MAX_RESULTS = 6;
const MAX_PAGE_FETCHES = 3;
const PAGE_TEXT_LIMIT = 6000;
const FETCH_TIMEOUT_MS = 8000;

let cachedToken = null;

function stripTags(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<header[\s\S]*?<\/header>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<[^>]+>/g, " ");
}

function decodeEntities(text) {
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

function cleanSnippet(snippet) {
  if (typeof snippet !== "string") return "";
  return decodeEntities(stripTags(snippet)).replace(/\s+/g, " ").trim();
}

function extractArticleText(html) {
  const articleMatch =
    /<article[^>]*id="article"[^>]*>([\s\S]*?)<\/article>/i.exec(html) ||
    /<article[^>]*>([\s\S]*?)<\/article>/i.exec(html);
  const source = articleMatch ? articleMatch[1] : html;
  const text = decodeEntities(stripTags(source)).replace(/\s+/g, " ").trim();
  return text.slice(0, PAGE_TEXT_LIMIT);
}

async function getToken() {
  if (cachedToken) return cachedToken;
  const response = await fetch(`${JW_CDN_BASE}/tokens/jworg.jwt`, {
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error("jw_token_failed");
  cachedToken = (await response.text()).trim();
  return cachedToken;
}

async function searchOnce(query, token) {
  const url = `${JW_CDN_BASE}/apis/search/results/${SEARCH_LANGUAGE}/${SEARCH_FILTER}/?q=${encodeURIComponent(query)}`;
  return fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json; charset=utf-8",
      Referer: JW_ORG_REFERER,
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
}

function collectItems(payload) {
  const items = [];
  for (const group of payload?.results ?? []) {
    for (const item of group?.results ?? []) {
      if (item?.type !== "item") continue;
      const url = item.links?.["jw.org"] || item.links?.wol || null;
      if (!url) continue;
      items.push({
        title: decodeEntities(String(item.title ?? "")).trim(),
        snippet: cleanSnippet(item.snippet),
        url,
        rank: item.insight?.rank ?? Number.MAX_SAFE_INTEGER,
      });
    }
  }
  return items.sort((a, b) => a.rank - b.rank);
}

async function fetchPageText(url) {
  try {
    const response = await fetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
        "Accept-Language": "pt-BR,pt;q=0.9",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return "";
    const html = await response.text();
    return extractArticleText(html);
  } catch {
    return "";
  }
}

/**
 * Busca na API pública do jw.org e retorna os melhores resultados em
 * português, com trecho do conteúdo das páginas mais relevantes.
 * Nunca lança exceção: falhas retornam lista vazia.
 */
export async function searchJwOrg(query) {
  const term = typeof query === "string" ? query.trim() : "";
  if (!term) return [];

  try {
    let token = await getToken();
    let response = await searchOnce(term, token);
    if (response.status === 401) {
      cachedToken = null;
      token = await getToken();
      response = await searchOnce(term, token);
    }
    if (!response.ok) return [];

    const items = collectItems(await response.json()).slice(0, MAX_RESULTS);
    if (items.length === 0) return [];

    const enriched = await Promise.all(
      items.map(async (item, index) => ({
        ...item,
        content: index < MAX_PAGE_FETCHES ? await fetchPageText(item.url) : "",
      }))
    );
    return enriched;
  } catch {
    return [];
  }
}
