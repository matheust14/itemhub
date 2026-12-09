import assert from "node:assert/strict";
import { test } from "node:test";
import handler from "../api/csp-report.js";

function invoke({ method = "POST", contentType = "application/csp-report", body }) {
  const headers = {};
  const response = {
    statusCode: 200,
    setHeader(name, value) {
      headers[name] = value;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
    end() {
      return this;
    },
  };

  handler({ method, headers: { "content-type": contentType }, body }, response);
  return { headers, response };
}

test("CSP report endpoint accepts a bounded report and logs only safe fields", () => {
  const originalWarn = console.warn;
  let output;
  console.warn = (value) => {
    output = value;
  };

  try {
    const result = invoke({
      body: {
        "csp-report": {
          "effective-directive": "style-src-attr",
          disposition: "report",
          "blocked-uri": "https://third-party.example/path?token=private",
          "document-uri": "https://itemhub.example/items?private=value",
        },
      },
    });

    assert.equal(result.response.statusCode, 204);
    assert.equal(result.headers["Cache-Control"], "no-store, max-age=0");
    assert.match(output, /"blockedOrigin":"https:\/\/third-party\.example"/);
    assert.doesNotMatch(output, /private|\/path/);
  } finally {
    console.warn = originalWarn;
  }
});

test("CSP report endpoint accepts Reporting API payloads", () => {
  const result = invoke({
    contentType: "application/reports+json",
    body: [
      {
        type: "csp-violation",
        body: {
          effectiveDirective: "script-src",
          disposition: "report",
          blockedURL: "https://cdn.example/script.js",
        },
      },
    ],
  });

  assert.equal(result.response.statusCode, 204);
});

test("CSP report endpoint rejects unsupported methods and content types", () => {
  assert.equal(invoke({ method: "GET", body: {} }).response.statusCode, 405);
  assert.equal(invoke({ contentType: "text/plain", body: {} }).response.statusCode, 415);
});

test("CSP report endpoint rejects malformed and oversized reports", () => {
  assert.equal(invoke({ body: { "csp-report": { "blocked-uri": "inline" } } }).response.statusCode, 400);
  assert.equal(invoke({ body: "x".repeat(8193) }).response.statusCode, 413);
});
