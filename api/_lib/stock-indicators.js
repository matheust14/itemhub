const FIRESTORE_API = "https://firestore.googleapis.com/v1";
const PAGE_SIZE = 1_000;
const MAX_ITEMS = 10_000;
const MAX_RECENT_MOVEMENTS = 20_000;
const STALE_MOVEMENT_DAYS = 90;
const MILLIS_PER_DAY = 24 * 60 * 60 * 1_000;
const VALID_ITEM_STATUSES = new Set(["DISPONIVEL", "ESTOQUE_BAIXO", "INDISPONIVEL", "INATIVO"]);

function createDataError(code) {
  return Object.assign(new Error(code), { code });
}

function firestoreFields(document) {
  return document?.fields && typeof document.fields === "object" ? document.fields : {};
}

function firestoreString(fields, name, fallback = "") {
  const value = fields[name];
  if (value === undefined) return fallback;
  if (typeof value.stringValue !== "string") throw createDataError("invalid_inventory_data");
  return value.stringValue;
}

function firestoreInteger(fields, name) {
  const value = fields[name];
  if (!value || typeof value.integerValue !== "string") {
    throw createDataError("invalid_inventory_data");
  }
  const number = Number(value.integerValue);
  if (!Number.isSafeInteger(number) || number < 0) throw createDataError("invalid_inventory_data");
  return number;
}

function firestoreTimestamp(fields, name) {
  const value = fields[name];
  if (value === undefined) return null;
  if (typeof value.timestampValue !== "string") throw createDataError("invalid_inventory_data");
  const time = Date.parse(value.timestampValue);
  if (!Number.isFinite(time)) throw createDataError("invalid_inventory_data");
  return new Date(time).toISOString();
}

function documentId(document) {
  const name = document?.name;
  if (typeof name !== "string") throw createDataError("invalid_inventory_data");
  const id = name.slice(name.lastIndexOf("/") + 1);
  if (!id) throw createDataError("invalid_inventory_data");
  return id;
}

function firestoreCollectionUrl(projectId, collectionName, orderBy, pageToken) {
  const url = new URL(
    `/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${collectionName}`,
    FIRESTORE_API
  );
  url.searchParams.set("pageSize", String(PAGE_SIZE));
  if (orderBy) url.searchParams.set("orderBy", orderBy);
  if (pageToken) url.searchParams.set("pageToken", pageToken);
  return url;
}

async function fetchFirestorePage({ projectId, collectionName, token, fields, orderBy, pageToken, signal }) {
  const url = firestoreCollectionUrl(projectId, collectionName, orderBy, pageToken);
  for (const field of fields) url.searchParams.append("mask.fieldPaths", field);

  let response;
  try {
    response = await fetch(url, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw createDataError("firestore_unavailable");
  }
  if (response.status === 401 || response.status === 403) throw createDataError("access_denied");
  if (!response.ok) throw createDataError("firestore_unavailable");

  try {
    return await response.json();
  } catch {
    throw createDataError("firestore_unavailable");
  }
}

async function listItemDocuments(projectId, token, signal) {
  const documents = [];
  let pageToken;
  do {
    const page = await fetchFirestorePage({
      projectId,
      collectionName: "items",
      token,
      fields: [
        "nome",
        "code",
        "quantidade",
        "quantidadeMinima",
        "unidade",
        "status",
        "categoria",
        "categoriaId",
        "criadoEm",
      ],
      pageToken,
      signal,
    });
    const pageDocuments = Array.isArray(page.documents) ? page.documents : [];
    documents.push(...pageDocuments);
    if (documents.length > MAX_ITEMS) throw createDataError("inventory_limit_exceeded");
    pageToken = page.nextPageToken;
  } while (pageToken);
  return documents;
}

function movementTime(document) {
  return firestoreTimestamp(firestoreFields(document), "criadoEm");
}

async function listRecentMovementDates(projectId, token, cutoff, signal) {
  const latestByItemId = new Map();
  let pageToken;
  let scannedCount = 0;
  let pastCutoff = false;

  while (pageToken !== null && !pastCutoff) {
    const page = await fetchFirestorePage({
      projectId,
      collectionName: "stockMovements",
      token,
      fields: ["itemId", "criadoEm"],
      orderBy: "criadoEm desc, __name__ desc",
      pageToken,
      signal,
    });
    const pageDocuments = Array.isArray(page.documents) ? page.documents : [];
    for (const document of pageDocuments) {
      scannedCount += 1;
      if (scannedCount > MAX_RECENT_MOVEMENTS) throw createDataError("movement_limit_exceeded");
      const fields = firestoreFields(document);
      const createdAt = movementTime(document);
      if (!createdAt) continue;
      if (Date.parse(createdAt) < cutoff) {
        pastCutoff = true;
        break;
      }
      const itemId = firestoreString(fields, "itemId");
      if (itemId && !latestByItemId.has(itemId)) {
        latestByItemId.set(itemId, createdAt);
      }
    }
    pageToken = page.nextPageToken || null;
  }
  return latestByItemId;
}

function mapItem(document) {
  const fields = firestoreFields(document);
  const quantity = firestoreInteger(fields, "quantidade");
  const minimum = firestoreInteger(fields, "quantidadeMinima");
  const storedStatus = firestoreString(fields, "status");
  if (storedStatus && !VALID_ITEM_STATUSES.has(storedStatus)) {
    throw createDataError("invalid_inventory_data");
  }

  return {
    id: documentId(document),
    publicacao: firestoreString(fields, "nome"),
    codigo: firestoreString(fields, "code"),
    quantidadeDisponivel: quantity,
    estoqueMinimo: minimum,
    unidade: firestoreString(fields, "unidade", "un"),
    categoria: firestoreString(fields, "categoria", "Sem categoria") || "Sem categoria",
    categoriaId: firestoreString(fields, "categoriaId"),
    criadoEm: firestoreTimestamp(fields, "criadoEm"),
    armazenadoComoInativo: storedStatus === "INATIVO",
  };
}

function classifyItem(item) {
  if (item.armazenadoComoInativo) return "INATIVA";
  if (item.quantidadeDisponivel === 0) return "ESGOTADA";
  if (item.quantidadeDisponivel <= item.estoqueMinimo) return "ALERTA";
  return "NORMAL";
}

function criticalityRatio(item) {
  if (item.quantidadeDisponivel === 0) return 0;
  return item.estoqueMinimo > 0 ? item.quantidadeDisponivel / item.estoqueMinimo : Number.POSITIVE_INFINITY;
}

function percent(value, total) {
  return total ? Math.round((value / total) * 1_000) / 10 : 0;
}

export function calculateStockIndicators(documents, latestMovements, now = Date.now()) {
  const cutoff = now - STALE_MOVEMENT_DAYS * MILLIS_PER_DAY;
  const publicacoes = documents.map((document) => {
    const item = mapItem(document);
    const ultimaMovimentacao = latestMovements.get(item.id) || null;
    const situacao = classifyItem(item);
    const semMovimentacao90Dias =
      !ultimaMovimentacao && item.criadoEm !== null && Date.parse(item.criadoEm) <= cutoff;

    return {
      id: item.id,
      publicacao: item.publicacao,
      codigo: item.codigo,
      categoria: item.categoria,
      quantidadeDisponivel: item.quantidadeDisponivel,
      estoqueMinimo: item.estoqueMinimo,
      unidade: item.unidade,
      situacao,
      razaoDisponivelMinimo: Number.isFinite(criticalityRatio(item))
        ? Math.round(criticalityRatio(item) * 1_000) / 1_000
        : null,
      ultimaMovimentacao,
      semMovimentacao90Dias,
    };
  });

  const counts = { ESGOTADA: 0, ALERTA: 0, NORMAL: 0, INATIVA: 0 };
  const categorias = new Map();
  let totalExemplares = 0;
  let exemplaresDisponiveis = 0;
  for (const publication of publicacoes) {
    counts[publication.situacao] += 1;
    totalExemplares += publication.quantidadeDisponivel;
    if (publication.situacao !== "INATIVA") {
      exemplaresDisponiveis += publication.quantidadeDisponivel;
    }
    const categoryKey = publication.categoria;
    const category = categorias.get(categoryKey) || { categoria: categoryKey, publicacoes: 0, exemplares: 0 };
    category.publicacoes += 1;
    category.exemplares += publication.quantidadeDisponivel;
    categorias.set(categoryKey, category);
  }

  const totalPublicacoes = publicacoes.length;
  const critical = publicacoes
    .filter((publication) => publication.situacao === "ESGOTADA" || publication.situacao === "ALERTA")
    .sort((first, second) => {
      const firstRatio = first.razaoDisponivelMinimo ?? Number.POSITIVE_INFINITY;
      const secondRatio = second.razaoDisponivelMinimo ?? Number.POSITIVE_INFINITY;
      return firstRatio - secondRatio || first.publicacao.localeCompare(second.publicacao, "pt-BR");
    });
  const semMovimentacao90Dias = publicacoes.filter((publication) => publication.semMovimentacao90Dias);

  return {
    indicadores: {
      totalPublicacoes,
      totalExemplares,
      exemplaresDisponiveis,
      esgotadas: counts.ESGOTADA,
      emAlerta: counts.ALERTA,
      normal: counts.NORMAL,
      inativas: counts.INATIVA,
      percentuais: {
        esgotadas: percent(counts.ESGOTADA, totalPublicacoes),
        emAlerta: percent(counts.ALERTA, totalPublicacoes),
        normal: percent(counts.NORMAL, totalPublicacoes),
        inativas: percent(counts.INATIVA, totalPublicacoes),
      },
      distribuicaoCategorias: [...categorias.values()].sort(
        (first, second) => second.exemplares - first.exemplares
      ),
      semMovimentacao90Dias: semMovimentacao90Dias.length,
      diasLimiteSemMovimentacao: STALE_MOVEMENT_DAYS,
    },
    publicacoes,
    publicacoesCriticas: critical.slice(0, 100).map((publication) => ({
      publicacao: publication.publicacao,
      codigo: publication.codigo,
      categoria: publication.categoria,
      quantidadeDisponivel: publication.quantidadeDisponivel,
      estoqueMinimo: publication.estoqueMinimo,
      unidade: publication.unidade,
      situacao: publication.situacao,
    })),
    top10Criticas: critical.slice(0, 10),
  };
}

export async function loadStockSnapshot({ projectId, token, signal, now = Date.now() }) {
  const documents = await listItemDocuments(projectId, token, signal);
  const latestMovements = await listRecentMovementDates(
    projectId,
    token,
    now - STALE_MOVEMENT_DAYS * MILLIS_PER_DAY,
    signal
  );
  return calculateStockIndicators(documents, latestMovements, now);
}
