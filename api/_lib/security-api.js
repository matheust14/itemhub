// API de segurança do ItemHub como função serverless da Vercel (Node.js).
// Substitui o backend Spring Boot: mesma superfície /api/*, mesmo contrato de
// erros {code, message, correlationId} e mesma lógica de permissões/auditoria.
// O frontend chama /api/* na mesma origem; api/[...path].js despacha para cá
// (ou faz proxy para o backend Java quando API_BACKEND=java).
//
// Credenciais: defina FIREBASE_SERVICE_ACCOUNT_JSON (JSON da chave da service
// account) nas variáveis de ambiente da Vercel. Sem ela, cai para Application
// Default Credentials (útil apenas em desenvolvimento local com gcloud).

import { randomUUID } from "node:crypto";

import { applicationDefault, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAppCheck } from "firebase-admin/app-check";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";

let firebaseInitError = null;
if (getApps().length === 0) {
  try {
    const serviceAccountJson = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
    if (serviceAccountJson) {
      initializeApp({ credential: cert(JSON.parse(serviceAccountJson)) });
    } else {
      initializeApp({
        credential: applicationDefault(),
        projectId: process.env.FIREBASE_PROJECT_ID,
      });
    }
  } catch (error) {
    firebaseInitError = error;
  }
}

const firebaseReady = getApps().length > 0;
const db = firebaseReady ? getFirestore() : null;
const auth = firebaseReady ? getAuth() : null;
const appCheck = firebaseReady ? getAppCheck() : null;

const FRONTEND_ORIGINS = (process.env.FRONTEND_ORIGINS || "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);
const ADMIN_MFA_REQUIRED =
  process.env.ADMIN_MFA_REQUIRED === "true" || process.env.FIREBASE_ADMIN_MFA_REQUIRED === "true";
const APP_CHECK_MODE = (process.env.APP_CHECK_MODE || "monitor").trim().toLowerCase();
const MAX_QUANTITY = 1_000_000_000;

const APP_ROLES = new Set(["VIEWER", "USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"]);
const ROLE_PERMISSIONS = {
  VIEWER: ["VIEW"],
  USER: ["VIEW", "CREATE", "EDIT"],
  MODERATOR: ["VIEW", "CREATE", "EDIT", "DELETE", "MANAGE_TAXONOMY", "RESTORE_BACKUP"],
  ADMIN: [
    "VIEW",
    "CREATE",
    "EDIT",
    "DELETE",
    "MANAGE_TAXONOMY",
    "RESTORE_BACKUP",
    "APPROVE_USERS",
    "VIEW_AUDIT",
    "MANAGE_PERMISSIONS",
    "DELETE_MOVEMENTS",
  ],
  SUPER_ADMIN: null, // todas
};

class ApiError extends Error {
  constructor(status, code, message, retryAfterSeconds = 0) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const badRequest = (code, message) => new ApiError(400, code, message);
const forbidden = (code, message) => new ApiError(403, code, message);
const notFound = (code, message) => new ApiError(404, code, message);
const conflict = (code, message) => new ApiError(409, code, message);

function isAdminRole(role) {
  return role === "ADMIN" || role === "SUPER_ADMIN";
}

function appRole(value) {
  const role = String(value ?? "").trim().toUpperCase();
  return APP_ROLES.has(role) ? role : "VIEWER";
}

function can(role, permission) {
  if (role === "SUPER_ADMIN") return true;
  return (ROLE_PERMISSIONS[role] || []).includes(permission);
}

function sanitize(value) {
  return value == null ? "" : String(value).replace(/<[^>]*>/g, "").trim();
}

function normalize(value) {
  return String(value ?? "")
    .trim()
    .toLocaleLowerCase("pt-BR")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");
}

function num(value) {
  return typeof value === "number" && Number.isFinite(value) ? Math.trunc(value) : 0;
}

function str(value) {
  return value == null ? "" : String(value);
}

function iso(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  return "";
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim();
  const realIp = req.headers["x-real-ip"];
  if (typeof realIp === "string" && realIp.trim()) return realIp.trim();
  return req.socket?.remoteAddress || "";
}

function truncate(value, max) {
  const text = value == null ? "" : String(value);
  return text.length <= max ? text : text.slice(0, max);
}

function auditEvent(principal, action, entity, entityId, details, changes, req) {
  return {
    userId: principal.uid,
    userName: truncate(principal.displayName.trim() ? principal.displayName : principal.email, 160),
    userRole: principal.role,
    action: truncate(action, 60),
    entity: truncate(entity, 60),
    entityId: truncate(entityId, 128),
    details: truncate(details, 500),
    changes: (changes || []).slice(0, 10).map((change) => ({
      field: truncate(change.field, 100),
      before: truncate(change.before, 200),
      after: truncate(change.after, 200),
    })),
    ip: truncate(clientIp(req), 64),
    userAgent: truncate(req.headers["user-agent"] || "", 512),
    criadoEm: FieldValue.serverTimestamp(),
  };
}

async function appendAudit(event) {
  await db.collection("auditLogs").add(event);
}

function auditRef() {
  return db.collection("auditLogs").doc();
}

function validateId(id) {
  if (id == null || !/^[A-Za-z0-9_-]{1,128}$/.test(String(id))) {
    throw badRequest("invalid_id", "Identificador inválido.");
  }
}

// ---------- Autenticação e autorização ----------

const RECENT_AUTH_PATHS = new Set([
  "/api/set-role",
  "/api/set-blocked",
  "/api/remove-user",
  "/api/approve-access",
  "/api/reject-access",
  "/api/audit/export",
]);

function requiresRecentAuth(path) {
  return (
    RECENT_AUTH_PATHS.has(path) || path.startsWith("/api/reports/") || path.startsWith("/api/admin/")
  );
}

function requireRecentAuth(principal) {
  const now = Math.floor(Date.now() / 1000);
  const fresh =
    principal.authTime > 0 &&
    principal.authTime <= now + 30 &&
    now - principal.authTime <= 300;
  if (!fresh) {
    throw forbidden("reauthentication_required", "Reautentique-se antes de continuar.");
  }
}

async function authenticate(req) {
  const authorization = req.headers.authorization;
  if (typeof authorization !== "string" || !/^Bearer\s+\S+$/i.test(authorization)) {
    throw new ApiError(401, "unauthenticated", "Entre novamente para continuar.");
  }
  let token;
  try {
    token = await auth.verifyIdToken(authorization.replace(/^Bearer\s+/i, ""), true);
  } catch {
    throw new ApiError(401, "invalid_token", "Sua sessão expirou ou não é válida. Entre novamente.");
  }
  if (token.email_verified !== true) {
    throw forbidden("email_unverified", "Confirme seu e-mail antes de continuar.");
  }

  const profileRef = db.collection("users").doc(token.uid);
  const snapshot = await profileRef.get();
  const data = snapshot.exists ? snapshot.data() : {};
  let status = str(data.status).trim().toUpperCase();
  if (!status) {
    status = token.approved === true && snapshot.exists ? "APPROVED" : "PENDING";
  }
  const active = data.active !== false && data.removido !== true;
  const approved = snapshot.exists && active && status === "APPROVED";

  const path = requestPath(req);
  const isRequestAccess = path === "/api/request-access";
  const isCurrentUser = path === "/api/auth/me";
  if (
    !approved &&
    !isCurrentUser &&
    !(isRequestAccess && status !== "BLOCKED" && status !== "REMOVED" && active)
  ) {
    const pending = status === "PENDING";
    throw forbidden(
      pending ? "approval_required" : "account_unavailable",
      pending
        ? "Sua solicitação de acesso aguarda aprovação."
        : "Esta conta não está autorizada a acessar o ItemHub."
    );
  }

  const role = appRole(data.role ?? token.role);
  const totpAuthenticated = token.firebase?.sign_in_second_factor === "totp";
  if (ADMIN_MFA_REQUIRED && isAdminRole(role) && !totpAuthenticated) {
    throw forbidden("admin_mfa_required", "Administradores precisam entrar com autenticação TOTP.");
  }

  const tokenName = typeof token.name === "string" ? token.name : "";
  return {
    uid: token.uid,
    email: token.email || "",
    displayName:
      typeof data.displayName === "string" && data.displayName.trim() ? data.displayName : tokenName,
    role,
    status,
    approved,
    authTime: Number(token.auth_time) || 0,
    totpAuthenticated,
    token,
    profile: data,
    profileExists: snapshot.exists,
    profileRef,
  };
}

function requestPath(req) {
  let path =
    typeof req.path === "string" && req.path
      ? req.path
      : new URL(req.url || "/", "http://localhost").pathname;
  // No emulador do Firebase o caminho chega como /{projeto}/{região}/api/...;
  // em produção (Cloud Run) chega direto como /api/... — e um cliente pode
  // chamar /items sem o prefixo. Normaliza tudo para /api/*.
  const emulatorPrefix = path.match(/^\/[^/]+\/[^/]+\/api(?=\/|$)/);
  if (emulatorPrefix) path = path.slice(emulatorPrefix[0].length) || "/api";
  if (path === "/") return "/api";
  if (path !== "/api" && !path.startsWith("/api/")) return `/api${path}`;
  return path;
}

function requirePermission(principal, permission) {
  if (!can(principal.role, permission)) {
    throw forbidden("forbidden", "Você não tem permissão para realizar esta operação.");
  }
}

function requireRole(principal, role) {
  if (principal.role !== role) {
    throw forbidden("forbidden", "Você não tem permissão para realizar esta operação.");
  }
}

// ---------- App Check e rate limit ----------

const appCheckCounters = { missing: 0, invalid: 0 };

async function checkAppCheck(req) {
  if (APP_CHECK_MODE === "off") return;
  const token = req.headers["x-firebase-appcheck"];
  if (typeof token !== "string" || !token.trim()) {
    if (APP_CHECK_MODE === "enforce") {
      throw new ApiError(401, "app_check_required", "A validação de integridade do aplicativo falhou.");
    }
    appCheckCounters.missing += 1;
    return;
  }
  try {
    await appCheck.verifyToken(token.trim());
  } catch {
    if (APP_CHECK_MODE === "enforce") {
      throw new ApiError(401, "app_check_required", "A validação de integridade do aplicativo falhou.");
    }
    appCheckCounters.invalid += 1;
  }
}

const rateWindows = new Map();

function rateLimitsFor(path) {
  if (path === "/api/request-access") return { key: "access", max: 3, windowMs: 3_600_000 };
  if (path === "/api/login-event") return { key: "login", max: 10, windowMs: 60_000 };
  if (
    path.startsWith("/api/") &&
    (path.includes("admin") ||
      path.includes("role") ||
      path.includes("approve") ||
      path.includes("blocked") ||
      path.includes("remove-user"))
  ) {
    return { key: "admin", max: 20, windowMs: 60_000 };
  }
  return { key: "general", max: 120, windowMs: 60_000 };
}

function consumeRate(key, limits, now) {
  const mapKey = `${key}:${limits.key}`;
  let window = rateWindows.get(mapKey);
  if (!window || now - window.startedAt >= limits.windowMs) {
    window = { startedAt: now, count: 1 };
    rateWindows.set(mapKey, window);
    return 0;
  }
  window.count += 1;
  if (window.count <= limits.max) return 0;
  return Math.max(1, Math.ceil((window.startedAt + limits.windowMs - now) / 1000));
}

function checkRateLimit(req, principal) {
  const limits = rateLimitsFor(requestPath(req));
  const now = Date.now();
  const ip = `ip:${clientIp(req) || "unknown"}`;
  const uid = principal ? `uid:${principal.uid}` : "uid:anonymous";
  const retryAfter = Math.max(consumeRate(ip, limits, now), consumeRate(uid, limits, now));
  if (retryAfter > 0) {
    throw new ApiError(429, "rate_limited", "Muitas solicitações. Aguarde e tente novamente.", retryAfter);
  }
  if (rateWindows.size > 10_000) {
    for (const [key, window] of rateWindows) {
      if (now - window.startedAt > limits.windowMs * 2) rateWindows.delete(key);
    }
  }
}

// ---------- Itens, movimentações e taxonomia ----------

function itemStatus(quantity, minimum, existingStatus) {
  if (existingStatus === "INATIVO") return "INATIVO";
  if (quantity <= 0) return "INDISPONIVEL";
  return quantity <= minimum ? "ESTOQUE_BAIXO" : "DISPONIVEL";
}

function itemRevision(snapshot) {
  const value = snapshot.get("atualizadoEm");
  if (!(value instanceof Timestamp)) return "";
  return `${value.seconds}:${value.nanoseconds}`;
}

function itemFields(input, principal, categoryName, locationName, create) {
  const quantity = input.quantity;
  const minimum = input.minQuantity;
  const data = {
    nome: sanitize(input.name),
    nomeNormalizado: normalize(input.name),
    descricao: sanitize(input.description),
    categoria: categoryName || "Geral",
    categoriaId: input.categoryId,
    localizacao: locationName || "Estante",
    localizacaoId: input.locationId,
    quantidade: quantity,
    quantidadeMinima: minimum,
    unidade: sanitize(input.unit),
    fornecedor: sanitize(input.supplier),
    code: String(input.code).trim(),
    status: itemStatus(quantity, minimum, null),
    atualizadoPor: principal.uid,
    atualizadoPorNome: principal.displayName.trim() ? principal.displayName : principal.email,
    atualizadoEm: FieldValue.serverTimestamp(),
  };
  if (create) {
    data.criadoPor = principal.uid;
    data.criadoPorNome = principal.displayName.trim() ? principal.displayName : principal.email;
    data.criadoEm = FieldValue.serverTimestamp();
  }
  return data;
}

const ITEM_CHANGE_FIELDS = {
  nome: "name",
  code: "code",
  descricao: "description",
  categoriaId: "categoryId",
  localizacaoId: "locationId",
  quantidade: "quantity",
  quantidadeMinima: "minQuantity",
  unidade: "unit",
  fornecedor: "supplier",
};

function displayValue(field, value) {
  if (field === "description") {
    return value == null || String(value).trim() === "" ? "Vazia" : "Preenchida";
  }
  return value == null ? "" : String(value);
}

function itemChanges(previous, next) {
  const changes = [];
  for (const [source, field] of Object.entries(ITEM_CHANGE_FIELDS)) {
    const before = previous[source];
    const after = next[source];
    if (before !== after && String(before ?? "") !== String(after ?? "")) {
      changes.push({ field, before: displayValue(field, before), after: displayValue(field, after) });
    }
  }
  return changes;
}

function validateItemInput(input) {
  const text = (value, max, required) => {
    const text = value == null ? "" : String(value);
    if (required && text.trim() === "") return false;
    return text.length <= max;
  };
  const quantity = toLong(input.quantity);
  const minQuantity = toLong(input.minQuantity);
  if (
    !text(input.name, 160, true) ||
    !text(input.code, 80, true) ||
    !text(input.description, 4000, false) ||
    !text(input.categoryId, 128, true) ||
    !text(input.categoryName, 100, false) ||
    !text(input.locationId, 128, true) ||
    !text(input.locationName, 100, false) ||
    !text(input.unit, 40, true) ||
    !text(input.supplier, 160, false) ||
    !text(input.expectedRevision, 80, false)
  ) {
    throw badRequest("invalid_request", "Revise os dados enviados e tente novamente.");
  }
  if (quantity == null || minQuantity == null) {
    throw badRequest("invalid_request", "Revise os dados enviados e tente novamente.");
  }
  if (
    quantity < 0 ||
    minQuantity < 0 ||
    quantity > MAX_QUANTITY ||
    minQuantity > MAX_QUANTITY
  ) {
    throw badRequest("invalid_quantity", "Informe quantidades entre zero e 1.000.000.000.");
  }
  return { ...input, quantity, minQuantity };
}

function toLong(value) {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) return Number(value.trim());
  return null;
}

async function getItem(id) {
  const snapshot = await db.collection("items").doc(id).get();
  if (!snapshot.exists) throw notFound("item_not_found", "Item não encontrado.");
  const data = snapshot.data();
  const quantity = num(data.quantidade);
  const minimum = num(data.quantidadeMinima);
  const categoryId = str(data.categoriaId);
  const locationId = str(data.localizacaoId);
  return {
    id,
    name: str(data.nome),
    code: str(data.code),
    description: str(data.descricao),
    categoryId,
    category: { id: categoryId, name: str(data.categoria) || "Geral" },
    locationId,
    location: { id: locationId, name: str(data.localizacao) || "Estante" },
    quantity,
    minQuantity: minimum,
    unit: str(data.unidade) || "exemplares",
    status: itemStatus(quantity, minimum, data.status),
    supplier: str(data.fornecedor),
    createdBy: str(data.criadoPor),
    createdByName: str(data.criadoPorNome) || undefined,
    updatedBy: str(data.atualizadoPor),
    updatedByName: str(data.atualizadoPorNome) || undefined,
    updatedAt: iso(data.atualizadoEm) || undefined,
    revision: itemRevision(snapshot),
    createdAt: iso(data.criadoEm),
  };
}

async function createItem(principal, input, req) {
  const id =
    input.id == null || String(input.id).trim() === ""
      ? db.collection("items").doc().id
      : String(input.id).trim();
  validateId(id);
  const itemRef = db.collection("items").doc(id);
  const categoryRef = db.collection("categories").doc(input.categoryId);
  const locationRef = db.collection("locations").doc(input.locationId);
  const auditRefDoc = auditRef();
  const actorName = principal.displayName.trim() ? principal.displayName : principal.email;

  await db.runTransaction(async (t) => {
    const existing = await t.get(itemRef);
    if (existing.exists) {
      throw conflict("item_exists", "Já existe um item com este identificador.");
    }
    const codeMatches = await t.get(
      db.collection("items").where("code", "==", String(input.code).trim()).limit(1)
    );
    if (!codeMatches.empty) {
      throw conflict("duplicate_code", "Já existe uma publicação com este código.");
    }
    const [category, location] = await Promise.all([t.get(categoryRef), t.get(locationRef)]);
    if (!category.exists || !location.exists) {
      throw badRequest("invalid_taxonomy", "Selecione uma categoria e uma estante válidas.");
    }
    const item = itemFields(
      input,
      principal,
      category.get("nome"),
      location.get("nome"),
      true
    );
    t.set(itemRef, item);
    t.set(
      auditRefDoc,
      auditEvent(
        principal,
        "CREATE",
        "Item",
        id,
        `Criou "${String(input.name).trim()}" (${String(input.code).trim()}).`,
        [],
        req
      )
    );
  });
  return getItem(id);
}

async function updateItem(principal, id, input, req) {
  validateId(id);
  const itemRef = db.collection("items").doc(id);
  const categoryRef = db.collection("categories").doc(input.categoryId);
  const locationRef = db.collection("locations").doc(input.locationId);
  const auditRefDoc = auditRef();

  await db.runTransaction(async (t) => {
    const previousSnap = await t.get(itemRef);
    if (!previousSnap.exists) throw notFound("item_not_found", "Item não encontrado.");
    const previous = previousSnap.data();
    const expected = input.expectedRevision;
    if (expected != null && String(expected).trim() !== "" && itemRevision(previousSnap) !== String(expected)) {
      throw conflict(
        "stale_item",
        "Este item foi alterado por outra pessoa. Reabra o formulário antes de salvar."
      );
    }
    const codeMatches = await t.get(
      db.collection("items").where("code", "==", String(input.code).trim()).limit(1)
    );
    if (codeMatches.docs.some((doc) => doc.id !== id)) {
      throw conflict("duplicate_code", "Já existe uma publicação com este código.");
    }
    const [category, location] = await Promise.all([t.get(categoryRef), t.get(locationRef)]);
    if (!category.exists || !location.exists) {
      throw badRequest("invalid_taxonomy", "Selecione uma categoria e uma estante válidas.");
    }
    const item = itemFields(input, principal, category.get("nome"), location.get("nome"), false);
    item.criadoPor = previous.criadoPor ?? "";
    item.criadoPorNome = previous.criadoPorNome ?? "";
    item.criadoEm = previous.criadoEm ?? FieldValue.serverTimestamp();
    t.set(itemRef, item, { merge: true });
    const changes = itemChanges(previous, item);
    if (changes.length) {
      t.set(
        auditRefDoc,
        auditEvent(
          principal,
          "UPDATE",
          "Item",
          id,
          `Editou "${String(input.name).trim()}" (${String(input.code).trim()}).`,
          changes,
          req
        )
      );
    }
  });
  return getItem(id);
}

async function deleteItem(principal, id, req) {
  validateId(id);
  const itemRef = db.collection("items").doc(id);
  const auditRefDoc = auditRef();
  await db.runTransaction(async (t) => {
    const snapshot = await t.get(itemRef);
    if (!snapshot.exists) throw notFound("item_not_found", "Item não encontrado.");
    const name = snapshot.get("nome");
    t.delete(itemRef);
    t.set(
      auditRefDoc,
      auditEvent(principal, "DELETE", "Item", id, `Excluiu "${name ?? id}".`, [], req)
    );
  });
}

async function registerMovement(principal, itemId, input, req) {
  validateId(itemId);
  const itemRef = db.collection("items").doc(itemId);
  const movementRef = db.collection("stockMovements").doc();
  const auditRefDoc = auditRef();
  const actorName = principal.displayName.trim() ? principal.displayName : principal.email;
  const reason = sanitize(input.reason);

  return db.runTransaction(async (t) => {
    const snapshot = await t.get(itemRef);
    if (!snapshot.exists) throw notFound("item_not_found", "Item não encontrado.");
    const item = snapshot.data();
    const previous = num(item.quantidade);
    const quantity = input.quantity;
    const next =
      input.type === "ENTRADA"
        ? previous + quantity
        : input.type === "SAIDA"
          ? previous - quantity
          : quantity;
    if (next < 0) {
      throw conflict("insufficient_stock", "A saída não pode ser maior que o saldo disponível.");
    }
    if (next > MAX_QUANTITY) {
      throw badRequest("quantity_too_large", "O saldo excede o limite permitido.");
    }
    const name = str(item.nome) || "Item";
    const unit = str(item.unidade) || "exemplares";
    const minimum = num(item.quantidadeMinima);

    t.update(itemRef, {
      quantidade: next,
      status: itemStatus(next, minimum, item.status),
      atualizadoPor: principal.uid,
      atualizadoPorNome: actorName,
      atualizadoEm: FieldValue.serverTimestamp(),
    });
    t.set(movementRef, {
      itemId,
      itemName: name,
      quantity,
      prevQuantity: previous,
      nextQuantity: next,
      type: input.type,
      reason,
      criadoPor: principal.uid,
      userName: actorName,
      criadoEm: FieldValue.serverTimestamp(),
    });
    t.set(
      auditRefDoc,
      auditEvent(
        principal,
        "STOCK_MOVEMENT",
        "StockMovement",
        movementRef.id,
        `${input.type} de ${quantity} em "${name}".`,
        [],
        req
      )
    );
    if (next <= 0 || next <= minimum) {
      const exhausted = next <= 0;
      t.set(db.collection("notifications").doc(), {
        title: exhausted ? "Estoque zerado" : "Estoque baixo",
        message: exhausted
          ? `"${name}" está sem exemplares.`
          : `"${name}" chegou a ${next} ${unit} (mínimo ${minimum}).`,
        type: exhausted ? "CRITICAL" : "WARNING",
        isRead: false,
        audience: "ALL",
        criadoPor: principal.uid,
        criadoEm: FieldValue.serverTimestamp(),
      });
    }
    return {
      id: movementRef.id,
      itemId,
      itemName: name,
      quantity,
      prevQuantity: previous,
      nextQuantity: next,
      type: input.type,
      reason,
      userId: principal.uid,
      userName: actorName,
      createdAt: new Date().toISOString(),
      unit,
      minQuantity: minimum,
    };
  });
}

function taxonomyCollection(kind) {
  if (kind !== "categories" && kind !== "locations") {
    throw notFound("taxonomy_not_found", "Tipo de registro inválido.");
  }
  return db.collection(kind);
}

function taxonomyEntity(kind) {
  return kind === "categories" ? "Categoria" : "Estante";
}

function validateTaxonomyName(value) {
  const name = sanitize(value);
  if (name === "" || name.length > 100) {
    throw badRequest("invalid_name", "O nome deve ter entre 1 e 100 caracteres.");
  }
  return name;
}

async function addTaxonomy(principal, kind, input, req) {
  const collection = taxonomyCollection(kind);
  const name = validateTaxonomyName(input.name);
  const normalized = normalize(name);
  const existing = await collection.where("nomeNormalizado", "==", normalized).limit(1).get();
  if (!existing.empty) {
    throw conflict("taxonomy_exists", "Já existe um registro com este nome.");
  }
  const reference = collection.doc();
  const auditRefDoc = auditRef();
  const actorName = principal.displayName.trim() ? principal.displayName : principal.email;
  await db.runTransaction(async (t) => {
    t.set(reference, {
      nome: name,
      nomeNormalizado: normalized,
      criadoPor: principal.uid,
      criadoPorNome: actorName,
      atualizadoPor: principal.uid,
      atualizadoPorNome: actorName,
      criadoEm: FieldValue.serverTimestamp(),
      atualizadoEm: FieldValue.serverTimestamp(),
    });
    t.set(
      auditRefDoc,
      auditEvent(principal, "CREATE", taxonomyEntity(kind), reference.id, `Criou "${name}".`, [], req)
    );
  });
  return { id: reference.id, name };
}

async function renameTaxonomy(principal, kind, id, input, req) {
  validateId(id);
  const name = validateTaxonomyName(input.name);
  const collection = taxonomyCollection(kind);
  const reference = collection.doc(id);
  const auditRefDoc = auditRef();
  await db.runTransaction(async (t) => {
    const snapshot = await t.get(reference);
    if (!snapshot.exists) throw notFound("taxonomy_not_found", "Registro não encontrado.");
    t.update(reference, {
      nome: name,
      nomeNormalizado: normalize(name),
      atualizadoPor: principal.uid,
      atualizadoPorNome: principal.displayName.trim() ? principal.displayName : principal.email,
      atualizadoEm: FieldValue.serverTimestamp(),
    });
    t.set(
      auditRefDoc,
      auditEvent(
        principal,
        "UPDATE",
        taxonomyEntity(kind),
        id,
        `Renomeou para "${name}".`,
        [{ field: "name", before: str(snapshot.get("nome")), after: name }],
        req
      )
    );
  });
  return { id, name };
}

async function deleteTaxonomy(principal, kind, id, req) {
  validateId(id);
  const field = kind === "categories" ? "categoriaId" : "localizacaoId";
  const reference = taxonomyCollection(kind).doc(id);
  const auditRefDoc = auditRef();
  await db.runTransaction(async (t) => {
    const snapshot = await t.get(reference);
    if (!snapshot.exists) throw notFound("taxonomy_not_found", "Registro não encontrado.");
    const uses = await t.get(db.collection("items").where(field, "==", id).limit(1));
    if (!uses.empty) {
      throw conflict("taxonomy_in_use", "Não é possível excluir: existem itens vinculados a este registro.");
    }
    t.delete(reference);
    t.set(
      auditRefDoc,
      auditEvent(
        principal,
        "DELETE",
        taxonomyEntity(kind),
        id,
        `Excluiu "${str(snapshot.get("nome"))}".`,
        [],
        req
      )
    );
  });
}

// ---------- Administração e acesso ----------

async function requestAccess(principal, req) {
  const authUser = await auth.getUser(principal.uid);
  const displayName = sanitize(
    [authUser.displayName, principal.token.name, principal.email].find((v) => v && String(v).trim()) || ""
  );
  const email = [authUser.email, principal.email].find((v) => v && String(v).trim()) || "";
  const photoURL =
    [authUser.photoURL, principal.token.picture].find((v) => v && String(v).trim()) || "";
  const provider =
    principal.token.firebase?.sign_in_provider === "google.com" ? "google" : "password";
  const requestRef = db.collection("accessRequests").doc(principal.uid);
  const auditRefDoc = auditRef();
  const notificationRef = db.collection("notifications").doc();

  const result = await db.runTransaction(async (t) => {
    const [profileSnap, requestSnap] = await Promise.all([t.get(principal.profileRef), t.get(requestRef)]);
    const profile = profileSnap.exists ? profileSnap.data() : {};
    const existing = requestSnap.exists ? requestSnap.data() : {};
    const status = str(existing.status ?? profile.status);
    if (status === "APPROVED") return "APPROVED";
    if (
      status === "BLOCKED" ||
      status === "REMOVED" ||
      profile.removido === true ||
      (profile.active === false && status !== "REJECTED")
    ) {
      throw forbidden("account_unavailable", "Esta conta não pode solicitar acesso.");
    }
    if (status === "PENDING") return "PENDING";
    const previousCount = num(existing.requestCount);
    if (status === "REJECTED") {
      if (previousCount >= 3) {
        throw new ApiError(
          429,
          "request_limit",
          "O limite de solicitações foi atingido. Entre em contato com um administrador.",
          3600
        );
      }
      const lastRequestAt = existing.lastRequestAt;
      if (lastRequestAt instanceof Timestamp) {
        const hours = (Date.now() - lastRequestAt.toMillis()) / 3_600_000;
        if (hours < 24) {
          throw new ApiError(
            429,
            "request_cooldown",
            "Aguarde 24 horas antes de enviar uma nova solicitação.",
            86400
          );
        }
      }
    }
    const nextCount = previousCount + 1;
    t.set(requestRef, {
      userId: principal.uid,
      displayName,
      email,
      photoURL,
      provider,
      status: "PENDING",
      requestedAt: FieldValue.serverTimestamp(),
      requestCount: nextCount,
      lastRequestAt: FieldValue.serverTimestamp(),
    });
    const profileData = {
      displayName,
      email,
      photoURL,
      provider,
      status: "PENDING",
      role: appRole(profile.role),
      active: true,
      requestedAt: FieldValue.serverTimestamp(),
      ultimoAcessoEm: FieldValue.serverTimestamp(),
    };
    if (!profileSnap.exists) profileData.criadoEm = FieldValue.serverTimestamp();
    t.set(principal.profileRef, profileData, { merge: true });
    t.set(
      auditRefDoc,
      auditEvent(principal, "LOGIN_REQUEST", "AccessRequest", principal.uid, "Solicitou acesso ao ItemHub.", [], req)
    );
    t.set(notificationRef, {
      title: "Nova solicitação de acesso",
      message: `${displayName} pediu acesso ao ItemHub.`,
      type: "INFO",
      isRead: false,
      audience: "ADMIN",
      criadoPor: principal.uid,
      criadoEm: FieldValue.serverTimestamp(),
    });
    return "PENDING";
  });
  return { status: result, notificationWarning: null };
}

async function decideAccess(principal, approved, input, req) {
  const uid = String(input.userId ?? "").trim();
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
    throw badRequest("invalid_user_id", "Informe um usuário válido.");
  }
  const assignedRole =
    input.role == null || String(input.role).trim() === "" ? "USER" : appRole(input.role);
  if (assignedRole === "SUPER_ADMIN" || (isAdminRole(assignedRole) && !can(principal.role, "MANAGE_ADMINS"))) {
    throw forbidden("admin_role_restricted", "Somente SUPER_ADMIN pode conceder papéis administrativos.");
  }
  const requestRef = db.collection("accessRequests").doc(uid);
  const profileRef = db.collection("users").doc(uid);
  const auditRefDoc = auditRef();
  const actorName = principal.displayName.trim() ? principal.displayName : principal.email;

  await db.runTransaction(async (t) => {
    const [requestSnap, profileSnap] = await Promise.all([t.get(requestRef), t.get(profileRef)]);
    if (!requestSnap.exists || !profileSnap.exists) {
      throw notFound("request_not_found", "Solicitação não encontrada.");
    }
    const accessRequest = requestSnap.data();
    if (accessRequest.status !== "PENDING") {
      throw conflict("request_already_decided", "Esta solicitação já foi analisada.");
    }
    const status = approved ? "APPROVED" : "REJECTED";
    t.update(requestRef, {
      status,
      decidedAt: FieldValue.serverTimestamp(),
      decidedBy: principal.uid,
      decidedByName: actorName,
      decisionNote: sanitize(input.note),
    });
    t.update(profileRef, {
      status,
      role: approved ? assignedRole : "VIEWER",
      active: approved,
      decidedAt: FieldValue.serverTimestamp(),
      decidedBy: principal.uid,
      decidedByName: actorName,
      rejectionReason: approved ? "" : sanitize(input.note),
    });
    t.set(
      auditRefDoc,
      auditEvent(
        principal,
        approved ? "ACCESS_APPROVED" : "ACCESS_REJECTED",
        "User",
        uid,
        `${approved ? "Aprovou" : "Rejeitou"} ${str(accessRequest.displayName)}.`,
        [{ field: "status", before: "PENDING", after: status }],
        req
      )
    );
  });

  const target = await auth.getUser(uid);
  const claims = { ...(target.customClaims || {}) };
  claims.role = approved ? assignedRole : "VIEWER";
  claims.admin = approved && isAdminRole(assignedRole);
  claims.approved = approved;
  claims.blocked = false;
  await auth.setCustomUserClaims(uid, claims);
  await auth.revokeRefreshTokens(uid);
  if (target.disabled === approved) {
    await auth.updateUser(uid, { disabled: !approved });
  }
  return {
    ok: true,
    alreadyDecided: false,
    decidedByName: principal.displayName.trim() ? principal.displayName : principal.email,
  };
}

async function getTargetUser(uid) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
    throw badRequest("invalid_user_id", "Informe um usuário válido.");
  }
  try {
    return await auth.getUser(uid);
  } catch (error) {
    if (error?.code === "auth/user-not-found") {
      throw notFound("user_not_found", "Usuário não encontrado.");
    }
    throw new ApiError(503, "firebase_unavailable", "O serviço de usuários está temporariamente indisponível.");
  }
}

async function updateUserClaims(uid, target, role, blocked, active) {
  const claims = { ...(target.customClaims || {}) };
  claims.role = role;
  claims.admin = isAdminRole(role);
  claims.blocked = blocked;
  claims.approved = active;
  await auth.setCustomUserClaims(uid, claims);
  await auth.revokeRefreshTokens(uid);
  if (target.disabled !== (!active || blocked)) {
    await auth.updateUser(uid, { disabled: !active || blocked });
  }
}

async function ensureAnotherAdminExists(t, excludedUid) {
  const admins = await t.get(
    db.collection("users").where("role", "in", ["ADMIN", "SUPER_ADMIN"]).where("active", "==", true)
  );
  const count = admins.docs.filter(
    (doc) =>
      doc.id !== excludedUid &&
      doc.get("status") === "APPROVED" &&
      doc.get("removido") !== true
  ).length;
  if (count === 0) {
    throw conflict("last_admin", "Não é possível remover o último administrador ativo.");
  }
}

async function changeRole(principal, input, req) {
  const targetUid = String(input.targetUid ?? "").trim();
  const nextRole = appRole(input.role);
  if (principal.uid === targetUid) {
    throw badRequest("self_role_change", "Você não pode alterar o próprio papel.");
  }
  const target = await getTargetUser(targetUid);
  const profileRef = db.collection("users").doc(targetUid);
  const lockRef = db.collection("system").doc("admin-access-control");
  const auditRefDoc = auditRef();

  await db.runTransaction(async (t) => {
    await t.get(lockRef);
    const snapshot = await t.get(profileRef);
    if (!snapshot.exists) throw conflict("profile_missing", "O perfil do usuário ainda não foi criado.");
    const profile = snapshot.data();
    if (
      profile.active === false ||
      profile.removido === true ||
      profile.status !== "APPROVED"
    ) {
      throw conflict("user_not_active", "O papel só pode ser alterado para uma conta aprovada e ativa.");
    }
    const previousRole = appRole(profile.role);
    if (previousRole === nextRole) {
      throw conflict("role_unchanged", "O usuário já possui este papel.");
    }
    if (
      previousRole === "SUPER_ADMIN" ||
      nextRole === "SUPER_ADMIN" ||
      ((isAdminRole(previousRole) || isAdminRole(nextRole)) && !can(principal.role, "MANAGE_ADMINS"))
    ) {
      throw forbidden("admin_role_restricted", "Somente SUPER_ADMIN pode alterar papéis administrativos.");
    }
    if (previousRole === "ADMIN" && nextRole !== "ADMIN") {
      await ensureAnotherAdminExists(t, targetUid);
    }
    t.set(lockRef, { updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    t.update(profileRef, {
      role: nextRole,
      active: true,
      papelAlteradoPor: principal.uid,
      papelAlteradoPorNome: principal.displayName.trim() ? principal.displayName : principal.email,
      papelAlteradoEm: FieldValue.serverTimestamp(),
    });
    t.set(
      auditRefDoc,
      auditEvent(
        principal,
        "ROLE_CHANGE",
        "User",
        targetUid,
        `Alterou o papel de ${target.displayName || targetUid}.`,
        [{ field: "role", before: previousRole, after: nextRole }],
        req
      )
    );
  });
  await updateUserClaims(targetUid, target, nextRole, false, true);
  return { ok: true, role: nextRole };
}

async function setBlocked(principal, input, req) {
  const uid = String(input.targetUid ?? "").trim();
  if (principal.uid === uid) {
    throw badRequest("self_block", "Você não pode bloquear a própria conta.");
  }
  const blocked = input.blocked === true;
  const target = await getTargetUser(uid);
  const profileRef = db.collection("users").doc(uid);
  const auditRefDoc = auditRef();

  await db.runTransaction(async (t) => {
    const snapshot = await t.get(profileRef);
    if (!snapshot.exists) throw conflict("profile_missing", "O perfil do usuário ainda não foi criado.");
    const profile = snapshot.data();
    const targetRole = appRole(profile.role);
    const currentStatus = str(profile.status);
    if ((blocked && currentStatus !== "APPROVED") || (!blocked && currentStatus !== "BLOCKED")) {
      throw conflict(
        "invalid_status_transition",
        blocked
          ? "Somente usuários aprovados podem ser bloqueados."
          : "Somente usuários bloqueados podem ser desbloqueados."
      );
    }
    if (
      targetRole === "SUPER_ADMIN" ||
      (targetRole === "ADMIN" && !can(principal.role, "MANAGE_ADMINS"))
    ) {
      throw forbidden("admin_role_restricted", "Somente SUPER_ADMIN pode bloquear administradores.");
    }
    if (blocked && targetRole === "ADMIN") {
      await ensureAnotherAdminExists(t, uid);
    }
    t.update(profileRef, {
      status: blocked ? "BLOCKED" : "APPROVED",
      active: !blocked,
      bloqueioAlteradoPor: principal.uid,
      bloqueioAlteradoPorNome: principal.displayName.trim() ? principal.displayName : principal.email,
      bloqueioAlteradoEm: FieldValue.serverTimestamp(),
    });
    t.set(
      auditRefDoc,
      auditEvent(
        principal,
        blocked ? "BLOCK" : "UNBLOCK",
        "User",
        uid,
        `${blocked ? "Bloqueou" : "Desbloqueou"} ${target.displayName || uid}.`,
        [{ field: "active", before: String(!blocked), after: String(blocked) }],
        req
      )
    );
  });
  const roleSnap = await profileRef.get();
  await updateUserClaims(uid, target, appRole(roleSnap.get("role")), blocked, !blocked);
  return { ok: true };
}

async function removeUser(principal, input, req) {
  const uid = String(input.targetUid ?? "").trim();
  if (principal.uid === uid) {
    throw badRequest("self_removal", "Você não pode remover o próprio acesso.");
  }
  const target = await getTargetUser(uid);
  const profileRef = db.collection("users").doc(uid);
  const auditRefDoc = auditRef();

  await db.runTransaction(async (t) => {
    const snapshot = await t.get(profileRef);
    if (!snapshot.exists) throw conflict("profile_missing", "O perfil do usuário ainda não foi criado.");
    const targetRole = appRole(snapshot.get("role"));
    if (isAdminRole(targetRole) && !can(principal.role, "MANAGE_ADMINS")) {
      throw forbidden("admin_role_restricted", "Somente SUPER_ADMIN pode remover administradores.");
    }
    if (isAdminRole(targetRole)) {
      await ensureAnotherAdminExists(t, uid);
    }
    t.update(profileRef, {
      role: "VIEWER",
      status: "REMOVED",
      active: false,
      removido: true,
      removidoPor: principal.uid,
      removidoPorNome: principal.displayName.trim() ? principal.displayName : principal.email,
      removidoEm: FieldValue.serverTimestamp(),
    });
    t.set(
      auditRefDoc,
      auditEvent(
        principal,
        "USER_REMOVAL",
        "User",
        uid,
        `Removeu o acesso de ${target.displayName || uid}.`,
        [{ field: "active", before: "true", after: "false" }],
        req
      )
    );
  });
  await auth.updateUser(uid, { disabled: true });
  await auth.revokeRefreshTokens(uid);
  await updateUserClaims(uid, target, "VIEWER", true, false);
  return { ok: true };
}

async function loginEvent(principal, req) {
  await principal.profileRef.update("ultimoAcessoEm", FieldValue.serverTimestamp());
  await appendAudit(
    auditEvent(principal, "LOGIN", "User", principal.uid, "Entrou no ItemHub.", [], req)
  );
  return { ok: true };
}

async function auditExport(principal, input, req) {
  const count = Number.isInteger(input.count) ? input.count : Number(input.count);
  if (!Number.isInteger(count) || count < 0 || count > 1_000_000) {
    throw badRequest("invalid_request", "Revise os dados enviados e tente novamente.");
  }
  await appendAudit(
    auditEvent(principal, "EXPORT", "AuditLog", "", `Exportou ${count} registros em relatório.`, [], req)
  );
  return { ok: true };
}

async function resetOperationalData(principal, req) {
  await appendAudit(
    auditEvent(principal, "RESET", "Sistema", "", "Redefiniu os dados operacionais do sistema.", [], req)
  );
  for (const name of ["items", "stockMovements", "categories", "locations", "notifications"]) {
    const collection = db.collection(name);
    for (;;) {
      const page = await collection.limit(400).get();
      if (page.empty) break;
      const batch = db.batch();
      page.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
      if (page.size < 400) break;
    }
  }
  return { ok: true };
}

function jsonSafe(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (Array.isArray(value)) return value.map(jsonSafe);
  if (value && typeof value === "object") {
    const out = {};
    for (const [key, entry] of Object.entries(value)) out[key] = jsonSafe(entry);
    return out;
  }
  return value;
}

async function auditPage(req) {
  const query = req.query || {};
  const pageSize = Math.trunc(Number(query.pageSize ?? 50));
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw badRequest("invalid_page_size", "O tamanho da página deve estar entre 1 e 100.");
  }
  let base = db.collection("auditLogs").orderBy("criadoEm", "desc");
  if (query.action) base = base.where("action", "==", String(query.action));
  if (query.entity) base = base.where("entity", "==", String(query.entity));
  if (query.userId) base = base.where("userId", "==", String(query.userId));
  const parseDate = (value, field) => {
    const time = Date.parse(String(value));
    if (Number.isNaN(time)) {
      throw badRequest("invalid_date", "Informe datas ISO-8601 válidas para filtrar a auditoria.");
    }
    return Timestamp.fromMillis(time);
  };
  if (query.from) base = base.where("criadoEm", ">=", parseDate(query.from));
  if (query.to) base = base.where("criadoEm", "<", parseDate(query.to));

  if (query.cursor) {
    const cursorDoc = await db.collection("auditLogs").doc(String(query.cursor)).get();
    if (!cursorDoc.exists) throw badRequest("invalid_cursor", "Cursor de paginação inválido.");
    base = base.startAfter(cursorDoc);
  }
  const snapshot = await base.limit(pageSize + 1).get();
  const logs = snapshot.docs.slice(0, pageSize).map((doc) => ({ id: doc.id, ...jsonSafe(doc.data()) }));
  const hasMore = snapshot.size > pageSize;
  const nextCursor = hasMore && logs.length ? String(logs[logs.length - 1].id) : "";
  return { logs, nextCursor, hasMore };
}

async function inventoryReport(req) {
  const query = req.query || {};
  const pageSize = Math.trunc(Number(query.pageSize ?? 100));
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw badRequest("invalid_page_size", "O tamanho da página deve estar entre 1 e 100.");
  }
  let q = db.collection("items").orderBy("criadoEm", "desc");
  if (query.cursor) {
    const cursorDoc = await db.collection("items").doc(String(query.cursor)).get();
    if (!cursorDoc.exists) throw badRequest("invalid_cursor", "Cursor de paginação inválido.");
    q = q.startAfter(cursorDoc);
  }
  const snapshot = await q.limit(pageSize + 1).get();
  const items = [];
  for (const doc of snapshot.docs.slice(0, pageSize)) {
    items.push(await getItem(doc.id));
  }
  const hasMore = snapshot.size > pageSize;
  const nextCursor = hasMore ? snapshot.docs[pageSize - 1].id : "";
  return { items, nextCursor, hasMore };
}

async function dashboardSummary(req) {
  const query = req.query || {};
  const days = Math.trunc(Number(query.days ?? 30));
  if (![7, 30, 365].includes(days)) {
    throw badRequest("invalid_period", "O período deve ser 7, 30 ou 365 dias.");
  }
  const categoryId = query.categoryId ? String(query.categoryId) : "";
  const start = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const startTs = Timestamp.fromDate(start);

  const items = await readAllPages("items", (q) => q.orderBy("criadoEm", "asc"));
  let totalQuantity = 0;
  const categories = new Map();
  const itemCategories = new Map();
  const statuses = new Map();
  for (const doc of items) {
    const data = doc.data();
    const itemCategoryId = str(data.categoriaId);
    itemCategories.set(doc.id, itemCategoryId);
    if (categoryId && itemCategoryId !== categoryId) continue;
    const quantity = num(data.quantidade);
    totalQuantity += quantity;
    const minimum = num(data.quantidadeMinima);
    let status = str(data.status);
    if (!status) {
      status = quantity <= 0 ? "INDISPONIVEL" : quantity <= minimum ? "ESTOQUE_BAIXO" : "DISPONIVEL";
    }
    statuses.set(status, (statuses.get(status) || 0) + 1);
    let row = categories.get(itemCategoryId);
    if (!row) {
      row = {
        categoryId: itemCategoryId,
        name: str(data.categoria) || "Geral",
        itemCount: 0,
        quantity: 0,
      };
      categories.set(itemCategoryId, row);
    }
    row.itemCount += 1;
    row.quantity += quantity;
  }

  const movementDays = new Map();
  const movements = await readAllPages("stockMovements", (q) =>
    q.where("criadoEm", ">=", startTs).orderBy("criadoEm", "asc")
  );
  for (const doc of movements) {
    const data = doc.data();
    if (categoryId && itemCategories.get(str(data.itemId)) !== categoryId) continue;
    const createdAt = data.criadoEm;
    if (!(createdAt instanceof Timestamp)) continue;
    const date = createdAt.toDate().toISOString().slice(0, 10);
    const type = str(data.type);
    if (!movementDays.has(date)) movementDays.set(date, {});
    const bucket = movementDays.get(date);
    bucket[type] = (bucket[type] || 0) + num(data.quantity);
  }

  const timeline = [];
  const firstDay = start.toISOString().slice(0, 10);
  for (let day = 0; day < days; day += 1) {
    const date = new Date(Date.parse(`${firstDay}T00:00:00Z`) + day * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const values = movementDays.get(date) || {};
    timeline.push({
      date,
      ENTRADA: values.ENTRADA || 0,
      SAIDA: values.SAIDA || 0,
      AJUSTE: values.AJUSTE || 0,
    });
  }

  return {
    periodDays: days,
    generatedAt: new Date().toISOString(),
    totalItems: [...categories.values()].reduce((sum, row) => sum + row.itemCount, 0),
    totalQuantity,
    available: statuses.get("DISPONIVEL") || 0,
    lowStock: statuses.get("ESTOQUE_BAIXO") || 0,
    unavailable: statuses.get("INDISPONIVEL") || 0,
    statuses: Object.fromEntries(statuses),
    categories: [...categories.values()],
    movementTimeline: timeline,
  };
}

async function readAllPages(collectionName, applyQuery) {
  const docs = [];
  let query = applyQuery(db.collection(collectionName));
  for (;;) {
    const snapshot = await query.limit(500).get();
    docs.push(...snapshot.docs);
    if (snapshot.size < 500) return docs;
    query = applyQuery(db.collection(collectionName)).startAfter(snapshot.docs[snapshot.size - 1]);
  }
}

async function getUserProfile(uid, principal) {
  if (uid !== principal.uid && !can(principal.role, "MANAGE_PERMISSIONS")) {
    throw forbidden("forbidden", "Você não tem permissão para realizar esta operação.");
  }
  const snapshot = await db.collection("users").doc(uid).get();
  if (!snapshot.exists) throw notFound("user_not_found", "Usuário não encontrado.");
  const data = snapshot.data();
  return {
    uid,
    displayName: data.displayName ?? null,
    email: data.email ?? null,
    role: data.role ?? null,
    status: data.status ?? null,
    active: data.active ?? null,
  };
}

// ---------- Router ----------

function parseBody(req) {
  const body = req.body;
  if (body == null) return {};
  if (typeof body === "string") {
    if (!body.trim()) return {};
    try {
      return JSON.parse(body);
    } catch {
      throw badRequest("invalid_request", "Revise os dados enviados e tente novamente.");
    }
  }
  if (typeof body !== "object" || Array.isArray(body)) {
    throw badRequest("invalid_request", "Revise os dados enviados e tente novamente.");
  }
  return body;
}

function sendJson(res, status, body, headers = {}) {
  res.status(status);
  for (const [name, value] of Object.entries(headers)) res.set(name, value);
  res.set("Cache-Control", "no-store, max-age=0");
  return res.json(body);
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (typeof origin === "string" && FRONTEND_ORIGINS.includes(origin)) {
    res.set("Access-Control-Allow-Origin", origin);
    res.set("Vary", "Origin");
  }
  res.set("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.set(
    "Access-Control-Allow-Headers",
    "Authorization, Content-Type, X-Correlation-Id, X-Firebase-AppCheck"
  );
  res.set("Access-Control-Expose-Headers", "X-Correlation-Id, Retry-After");
  res.set("Access-Control-Max-Age", "600");
}

// ---------- Anotações ----------

const NOTE_TYPES = new Set(["ANOTACAO", "OBSERVACAO"]);

function noteToApi(id, data) {
  return {
    id,
    title: str(data.titulo),
    text: str(data.texto),
    type: data.tipo === "OBSERVACAO" ? "OBSERVACAO" : "ANOTACAO",
    pinned: data.fixada === true,
    itemId: str(data.publicacaoId) || undefined,
    itemName: str(data.publicacaoNome) || undefined,
    authorId: str(data.criadoPor),
    authorName: str(data.criadoPorNome) || undefined,
    createdAt: iso(data.criadoEm),
    updatedAt: iso(data.atualizadoEm) || undefined,
  };
}

function validateNoteInput(input) {
  const title = input.title == null ? "" : String(input.title);
  const text = input.text == null ? "" : String(input.text);
  const type = String(input.type ?? "ANOTACAO").trim().toUpperCase();
  const itemId = input.itemId == null ? "" : String(input.itemId).trim();
  if (
    title.trim() === "" ||
    title.length > 160 ||
    text.length > 8000 ||
    !NOTE_TYPES.has(type) ||
    itemId.length > 128
  ) {
    throw badRequest("invalid_request", "Revise os dados enviados e tente novamente.");
  }
  return {
    title: sanitize(title),
    text: sanitize(text),
    type,
    itemId,
    pinned: input.pinned === true,
  };
}

async function resolveNoteItem(itemId) {
  if (!itemId) return { id: "", name: "" };
  validateId(itemId);
  const snapshot = await db.collection("items").doc(itemId).get();
  if (!snapshot.exists) {
    throw badRequest("invalid_item", "A publicação vinculada não foi encontrada.");
  }
  return { id: itemId, name: str(snapshot.get("nome")) };
}

function noteActorName(principal) {
  return principal.displayName.trim() ? principal.displayName : principal.email;
}

function noteFields(input, principal, item, create) {
  const data = {
    titulo: input.title,
    texto: input.text,
    tipo: input.type,
    fixada: input.pinned,
    publicacaoId: item.id,
    publicacaoNome: item.name,
    atualizadoPor: principal.uid,
    atualizadoPorNome: noteActorName(principal),
    atualizadoEm: FieldValue.serverTimestamp(),
  };
  if (create) {
    data.criadoPor = principal.uid;
    data.criadoPorNome = noteActorName(principal);
    data.criadoEm = FieldValue.serverTimestamp();
  }
  return data;
}

async function listNotes(itemId) {
  const base = db.collection("notes");
  const snapshot = itemId
    ? await base.where("publicacaoId", "==", itemId).limit(200).get()
    : await base.limit(500).get();
  return snapshot.docs
    .map((doc) => noteToApi(doc.id, doc.data()))
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) || String(b.createdAt).localeCompare(String(a.createdAt))
    );
}

async function createNote(principal, input, req) {
  const item = await resolveNoteItem(input.itemId);
  const ref = db.collection("notes").doc();
  const batch = db.batch();
  batch.set(ref, noteFields(input, principal, item, true));
  batch.set(
    auditRef(),
    auditEvent(
      principal,
      "CREATE",
      "Anotacao",
      ref.id,
      `Criou anotação "${input.title}".`,
      [],
      req
    )
  );
  await batch.commit();
  const snapshot = await ref.get();
  return noteToApi(ref.id, snapshot.data());
}

async function updateNote(principal, id, input, req) {
  validateId(id);
  const ref = db.collection("notes").doc(id);
  const item = await resolveNoteItem(input.itemId);
  const batch = db.batch();
  batch.set(
    ref,
    noteFields(input, principal, item, false),
    { merge: true }
  );
  batch.set(
    auditRef(),
    auditEvent(
      principal,
      "UPDATE",
      "Anotacao",
      id,
      `Atualizou anotação "${input.title}".`,
      [],
      req
    )
  );
  await batch.commit();
  const snapshot = await ref.get();
  if (!snapshot.exists) throw notFound("note_not_found", "Anotação não encontrada.");
  return noteToApi(id, snapshot.data());
}

async function deleteNote(principal, id, req) {
  validateId(id);
  const ref = db.collection("notes").doc(id);
  const snapshot = await ref.get();
  if (!snapshot.exists) throw notFound("note_not_found", "Anotação não encontrada.");
  const batch = db.batch();
  batch.delete(ref);
  batch.set(
    auditRef(),
    auditEvent(
      principal,
      "DELETE",
      "Anotacao",
      id,
      `Excluiu anotação "${str(snapshot.get("titulo"))}".`,
      [],
      req
    )
  );
  await batch.commit();
  return { ok: true };
}

async function route(req, res, principal) {
  const path = requestPath(req);
  const method = req.method.toUpperCase();
  const body = parseBody(req);
  let match;

  if (method === "GET" && path === "/api/auth/me") {
    return sendJson(res, 200, {
      uid: principal.uid,
      email: principal.email,
      role: principal.role,
      status: principal.status,
      approved: principal.approved,
    });
  }
  if (method === "POST" && path === "/api/login-event") {
    requirePermission(principal, "VIEW");
    return sendJson(res, 200, await loginEvent(principal, req));
  }
  if (method === "POST" && path === "/api/request-access") {
    return sendJson(res, 200, await requestAccess(principal, req));
  }
  if (method === "POST" && path === "/api/approve-access") {
    requirePermission(principal, "APPROVE_USERS");
    return sendJson(res, 200, await decideAccess(principal, true, body, req));
  }
  if (method === "POST" && path === "/api/reject-access") {
    requirePermission(principal, "APPROVE_USERS");
    return sendJson(res, 200, await decideAccess(principal, false, body, req));
  }
  if (method === "POST" && path === "/api/set-role") {
    requirePermission(principal, "MANAGE_PERMISSIONS");
    return sendJson(res, 200, await changeRole(principal, body, req));
  }
  if (method === "POST" && path === "/api/set-blocked") {
    requirePermission(principal, "MANAGE_PERMISSIONS");
    return sendJson(res, 200, await setBlocked(principal, body, req));
  }
  if (method === "POST" && path === "/api/remove-user") {
    requirePermission(principal, "REMOVE_USERS");
    return sendJson(res, 200, await removeUser(principal, body, req));
  }
  if (method === "POST" && path === "/api/clear-audit-logs") {
    requirePermission(principal, "CLEAR_AUDIT");
    throw conflict(
      "audit_append_only",
      "A auditoria é imutável e não pode ser apagada. Exporte os registros e aplique retenção no armazenamento."
    );
  }
  if (method === "POST" && path === "/api/admin/reset") {
    requireRole(principal, "SUPER_ADMIN");
    return sendJson(res, 200, await resetOperationalData(principal, req));
  }
  if (method === "GET" && path === "/api/admin/audit") {
    requirePermission(principal, "VIEW_AUDIT");
    return sendJson(res, 200, await auditPage(req));
  }
  if (method === "POST" && path === "/api/audit/export") {
    requirePermission(principal, "VIEW_AUDIT");
    return sendJson(res, 200, await auditExport(principal, body, req));
  }
  if (method === "GET" && path === "/api/dashboard") {
    requirePermission(principal, "VIEW");
    return sendJson(res, 200, await dashboardSummary(req));
  }
  if (method === "GET" && path === "/api/reports/inventory") {
    requirePermission(principal, "VIEW");
    return sendJson(res, 200, await inventoryReport(req));
  }
  if ((match = path.match(/^\/api\/users\/([^/]+)$/)) && method === "GET") {
    return sendJson(res, 200, await getUserProfile(decodeURIComponent(match[1]), principal));
  }
  if (method === "POST" && path === "/api/items") {
    requirePermission(principal, "CREATE");
    const input = validateItemInput(body);
    return sendJson(res, 200, await createItem(principal, input, req));
  }
  if ((match = path.match(/^\/api\/items\/([^/]+)\/movements$/)) && method === "POST") {
    requirePermission(principal, "EDIT");
    const itemId = decodeURIComponent(match[1]);
    const type = String(body.type ?? "");
    const quantity = toLong(body.quantity);
    const reason = sanitize(body.reason);
    if (!["ENTRADA", "SAIDA", "AJUSTE"].includes(type) || quantity == null) {
      throw badRequest("invalid_request", "Revise os dados enviados e tente novamente.");
    }
    if (quantity < 0 || quantity > MAX_QUANTITY || (type !== "AJUSTE" && quantity === 0)) {
      throw badRequest("invalid_quantity", "Informe uma quantidade válida para a movimentação.");
    }
    if (reason === "" || reason.length > 500) {
      throw badRequest("invalid_request", "Revise os dados enviados e tente novamente.");
    }
    return sendJson(res, 200, await registerMovement(principal, itemId, { type, quantity, reason }, req));
  }
  if ((match = path.match(/^\/api\/items\/([^/]+)$/))) {
    const id = decodeURIComponent(match[1]);
    if (method === "PUT") {
      requirePermission(principal, "EDIT");
      const input = validateItemInput(body);
      return sendJson(res, 200, await updateItem(principal, id, input, req));
    }
    if (method === "DELETE") {
      requirePermission(principal, "DELETE");
      await deleteItem(principal, id, req);
      return sendJson(res, 200, { ok: true });
    }
  }
  if (method === "GET" && path === "/api/notes") {
    requirePermission(principal, "VIEW");
    const itemId = new URL(req.url || "/", "http://localhost").searchParams.get("itemId") || "";
    return sendJson(res, 200, await listNotes(itemId));
  }
  if (method === "POST" && path === "/api/notes") {
    requirePermission(principal, "CREATE");
    return sendJson(res, 200, await createNote(principal, validateNoteInput(body), req));
  }
  if ((match = path.match(/^\/api\/notes\/([^/]+)$/))) {
    const id = decodeURIComponent(match[1]);
    if (method === "PUT") {
      requirePermission(principal, "EDIT");
      return sendJson(res, 200, await updateNote(principal, id, validateNoteInput(body), req));
    }
    if (method === "DELETE") {
      requirePermission(principal, "EDIT");
      return sendJson(res, 200, await deleteNote(principal, id, req));
    }
  }
  if (method === "POST" && path === "/api/categories") {
    requirePermission(principal, "MANAGE_TAXONOMY");
    return sendJson(res, 200, await addTaxonomy(principal, "categories", body, req));
  }
  if (method === "POST" && path === "/api/locations") {
    requirePermission(principal, "MANAGE_TAXONOMY");
    return sendJson(res, 200, await addTaxonomy(principal, "locations", body, req));
  }
  if ((match = path.match(/^\/api\/categories\/([^/]+)$/))) {
    const id = decodeURIComponent(match[1]);
    if (method === "PUT") {
      requirePermission(principal, "MANAGE_TAXONOMY");
      return sendJson(res, 200, await renameTaxonomy(principal, "categories", id, body, req));
    }
    if (method === "DELETE") {
      requirePermission(principal, "MANAGE_TAXONOMY");
      await deleteTaxonomy(principal, "categories", id, req);
      return sendJson(res, 200, { ok: true });
    }
  }
  if ((match = path.match(/^\/api\/locations\/([^/]+)$/))) {
    const id = decodeURIComponent(match[1]);
    if (method === "PUT") {
      requirePermission(principal, "MANAGE_TAXONOMY");
      return sendJson(res, 200, await renameTaxonomy(principal, "locations", id, body, req));
    }
    if (method === "DELETE") {
      requirePermission(principal, "MANAGE_TAXONOMY");
      await deleteTaxonomy(principal, "locations", id, req);
      return sendJson(res, 200, { ok: true });
    }
  }

  throw notFound("not_found", "Recurso não encontrado.");
}

// Resposta intermediária: as rotas usam a API express-like (status/set/json/end);
// aqui coletamos tudo e devolvemos {status, headers, body} para a Vercel.
function createResShim() {
  const shim = {
    _status: 200,
    _headers: {},
    _payload: undefined,
    status(code) {
      shim._status = code;
      return shim;
    },
    set(name, value) {
      shim._headers[String(name).toLowerCase()] = String(value);
      return shim;
    },
    json(body) {
      shim._payload = JSON.stringify(body);
      return shim;
    },
    send(body) {
      shim._payload = Buffer.isBuffer(body) ? body.toString("utf8") : String(body ?? "");
      return shim;
    },
    end() {
      return shim;
    },
    result() {
      const headers = { ...shim._headers };
      if (shim._payload == null) {
        return { status: shim._status, headers, body: "" };
      }
      if (!headers["content-type"]) {
        headers["content-type"] = "application/json; charset=utf-8";
      }
      return { status: shim._status, headers, body: shim._payload };
    },
  };
  return shim;
}

function firebaseUnavailableResponse(res, correlationId) {
  return sendJson(res, 503, {
    code: "firebase_unavailable",
    message: "O serviço de dados está temporariamente indisponível.",
    correlationId,
  });
}

export async function handleApiRequest(req) {
  const res = createResShim();
  const correlationId =
    (typeof req.headers["x-correlation-id"] === "string" && req.headers["x-correlation-id"]) ||
    randomUUID();
  try {
    if (!firebaseReady || firebaseInitError) {
      console.error("security-api/firebase-init", String(firebaseInitError || "not initialized"));
      firebaseUnavailableResponse(res, correlationId);
      return res.result();
    }
    applyCors(req, res);
    if (req.method.toUpperCase() === "OPTIONS") {
      res.status(204).end();
      return res.result();
    }
    const contentLength = Number(req.headers["content-length"] || 0);
    if (Number.isFinite(contentLength) && contentLength > 1024 * 1024) {
      throw new ApiError(413, "payload_too_large", "O corpo da solicitação excede o limite permitido.");
    }
    const path = requestPath(req);
    const principal = await authenticate(req);
    await checkAppCheck(req);
    checkRateLimit(req, principal);
    if (requiresRecentAuth(path)) {
      requireRecentAuth(principal);
    }
    await route(req, res, principal);
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.retryAfterSeconds > 0) {
        res.set("Retry-After", String(error.retryAfterSeconds));
      }
      sendJson(res, error.status, {
        code: error.code,
        message: error.message,
        correlationId,
      });
    } else {
      console.error(
        "security-api/unhandled",
        JSON.stringify({
          path: requestPath(req),
          method: req.method,
          error: String(error),
        })
      );
      sendJson(res, 500, {
        code: "internal_error",
        message: "Não foi possível concluir a operação. Tente novamente.",
        correlationId,
      });
    }
  }
  return res.result();
}
