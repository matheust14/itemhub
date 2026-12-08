const MAX_BODY_BYTES = 8 * 1024;
const MAX_REPORTS = 5;
const ACCEPTED_CONTENT_TYPES = new Set([
  "application/csp-report",
  "application/reports+json",
  "application/json"
]);

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "8kb"
    }
  }
};

function boundedText(value, pattern, maxLength = 64) {
  return typeof value === "string" && value.length <= maxLength && pattern.test(value)
    ? value
    : undefined;
}

function originOnly(value) {
  if (typeof value !== "string" || value.length > 2048) return undefined;
  try {
    return new URL(value).origin;
  } catch {
    return undefined;
  }
}

function normalizeReport(entry) {
  const body = entry?.["csp-report"] ?? entry?.body ?? entry;
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;

  const effectiveDirective = boundedText(
    body["effective-directive"] ?? body.effectiveDirective ?? body["violated-directive"],
    /^[a-z-]+$/
  );
  if (!effectiveDirective) return null;

  return {
    effectiveDirective,
    disposition: boundedText(body.disposition, /^(enforce|report)$/),
    blockedOrigin: originOnly(body["blocked-uri"] ?? body.blockedURL),
    documentOrigin: originOnly(body["document-uri"] ?? body.documentURL)
  };
}

function respond(res, status, body) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  if (status === 204) return res.status(status).end();
  return res.status(status).json(body);
}

export default function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return respond(res, 405, { error: "method_not_allowed" });
  }

  const contentType = req.headers["content-type"]?.split(";")[0]?.trim().toLowerCase();
  if (!ACCEPTED_CONTENT_TYPES.has(contentType)) {
    return respond(res, 415, { error: "unsupported_media_type" });
  }

  let payload = req.body;
  if (typeof payload === "string") {
    if (Buffer.byteLength(payload, "utf8") > MAX_BODY_BYTES) {
      return respond(res, 413, { error: "payload_too_large" });
    }
    try {
      payload = JSON.parse(payload);
    } catch {
      return respond(res, 400, { error: "invalid_report" });
    }
  }

  if (!payload || typeof payload !== "object") {
    return respond(res, 400, { error: "invalid_report" });
  }
  if (Buffer.byteLength(JSON.stringify(payload), "utf8") > MAX_BODY_BYTES) {
    return respond(res, 413, { error: "payload_too_large" });
  }

  const reports = (Array.isArray(payload) ? payload : [payload])
    .slice(0, MAX_REPORTS)
    .map(normalizeReport)
    .filter(Boolean);

  if (reports.length === 0) {
    return respond(res, 400, { error: "invalid_report" });
  }

  console.warn(JSON.stringify({ event: "csp_violation", reports }));
  return respond(res, 204);
}
