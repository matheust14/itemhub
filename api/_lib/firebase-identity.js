import { verify as verifySignature } from "node:crypto";

const FIREBASE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
const ALLOWED_ROLES = new Set(["VIEWER", "USER", "MODERATOR", "ADMIN", "SUPER_ADMIN"]);
let signingCertificates = null;
let signingCertificatesExpireAt = 0;

function createError(code) {
  return Object.assign(new Error(code), { code });
}

function decodeJwtSegment(segment) {
  try {
    const value = JSON.parse(Buffer.from(segment, "base64url").toString("utf8"));
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

async function getSigningCertificate(kid) {
  const now = Date.now();
  if (signingCertificates && signingCertificatesExpireAt > now && signingCertificates[kid]) {
    return signingCertificates[kid];
  }

  let response;
  try {
    response = await fetch(FIREBASE_CERTS_URL, {
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw createError("identity_provider_unavailable");
  }
  if (!response.ok) throw createError("identity_provider_unavailable");

  let certificates;
  try {
    certificates = await response.json();
  } catch {
    throw createError("identity_provider_unavailable");
  }
  if (!certificates || typeof certificates !== "object" || Array.isArray(certificates)) {
    throw createError("identity_provider_unavailable");
  }

  const maxAge = response.headers.get("cache-control")?.match(/max-age=(\d+)/i)?.[1];
  const ttlSeconds = maxAge ? Math.max(60, Math.min(Number(maxAge), 86_400)) : 3_600;
  signingCertificates = certificates;
  signingCertificatesExpireAt = Date.now() + ttlSeconds * 1_000;

  if (typeof certificates[kid] !== "string") throw createError("invalid_identity_token");
  return certificates[kid];
}

async function verifyFirebaseIdToken(token, projectId) {
  const segments = token.split(".");
  if (segments.length !== 3) throw createError("invalid_identity_token");

  const header = decodeJwtSegment(segments[0]);
  const claims = decodeJwtSegment(segments[1]);
  if (!header || !claims || header.alg !== "RS256" || typeof header.kid !== "string") {
    throw createError("invalid_identity_token");
  }

  const certificate = await getSigningCertificate(header.kid);
  let validSignature;
  try {
    validSignature = verifySignature(
      "RSA-SHA256",
      Buffer.from(`${segments[0]}.${segments[1]}`),
      certificate,
      Buffer.from(segments[2], "base64url")
    );
  } catch {
    throw createError("invalid_identity_token");
  }
  if (!validSignature) throw createError("invalid_identity_token");

  const now = Math.floor(Date.now() / 1_000);
  if (
    claims.iss !== `https://securetoken.google.com/${projectId}` ||
    claims.aud !== projectId ||
    typeof claims.sub !== "string" ||
    claims.sub.length < 1 ||
    claims.sub.length > 128 ||
    typeof claims.exp !== "number" ||
    claims.exp <= now ||
    typeof claims.iat !== "number" ||
    claims.iat > now + 60 ||
    claims.email_verified !== true ||
    claims.approved !== true ||
    claims.blocked === true
  ) {
    throw createError("invalid_identity_token");
  }

  return claims.sub;
}

function firestoreField(fields, name) {
  return fields?.[name];
}

function firestoreString(fields, name, fallback = "") {
  const value = firestoreField(fields, name);
  return typeof value?.stringValue === "string" ? value.stringValue : fallback;
}

function firestoreBoolean(fields, name, fallback) {
  const value = firestoreField(fields, name);
  return typeof value?.booleanValue === "boolean" ? value.booleanValue : fallback;
}

async function verifyCurrentProfile(token, uid, projectId, signal) {
  const profileUrl = new URL(
    `/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/users/${encodeURIComponent(uid)}`,
    "https://firestore.googleapis.com"
  );
  let response;
  try {
    response = await fetch(profileUrl, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: signal || AbortSignal.timeout(10_000),
    });
  } catch {
    throw createError("identity_provider_unavailable");
  }

  if (response.status === 401 || response.status === 403 || response.status === 404) {
    throw createError("access_denied");
  }
  if (!response.ok) throw createError("identity_provider_unavailable");

  let profile;
  try {
    profile = await response.json();
  } catch {
    throw createError("identity_provider_unavailable");
  }
  const fields = profile?.fields;
  const role = firestoreString(fields, "role", "VIEWER").toUpperCase();
  const status = firestoreString(fields, "status", "APPROVED").toUpperCase();
  if (
    !fields ||
    !ALLOWED_ROLES.has(role) ||
    status !== "APPROVED" ||
    !firestoreBoolean(fields, "active", true) ||
    firestoreBoolean(fields, "removido", false)
  ) {
    throw createError("access_denied");
  }
}

export async function authorizeFirebaseUser(token, options = {}) {
  const projectId =
    options.projectId || process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID;
  if (!projectId) throw createError("firebase_not_configured");
  const uid = await verifyFirebaseIdToken(token, projectId);
  await verifyCurrentProfile(token, uid, projectId, options.signal);
  return { uid, projectId };
}
