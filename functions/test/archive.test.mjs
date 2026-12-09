import assert from "node:assert/strict";
import { test } from "node:test";

import { archiveAuditRecord } from "../src/archive.js";

test("archive writes a deterministic immutable object once", async () => {
  const calls = [];
  const bucket = {
    file(path) {
      assert.equal(path, "audit/audit-123.json");
      return {
        async save(payload, options) {
          calls.push({ payload: JSON.parse(payload), options });
        },
      };
    },
  };

  await archiveAuditRecord({
    bucket,
    auditId: "audit-123",
    eventId: "event-456",
    eventTime: "2026-01-01T00:00:00Z",
    data: { action: "ROLE_CHANGE" },
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].payload.data.action, "ROLE_CHANGE");
  assert.deepEqual(calls[0].options.preconditionOpts, { ifGenerationMatch: 0 });
});

test("archive treats a duplicate object as an idempotent retry", async () => {
  const bucket = {
    file() {
      return {
        async save() {
          const error = new Error("already exists");
          error.code = 412;
          throw error;
        },
      };
    },
  };

  await assert.doesNotReject(
    archiveAuditRecord({
      bucket,
      auditId: "audit-123",
      eventId: "event-456",
      eventTime: "2026-01-01T00:00:00Z",
      data: { action: "ROLE_CHANGE" },
    })
  );
});

test("archive propagates storage failures so event delivery can retry", async () => {
  const failure = new Error("bucket unavailable");
  const bucket = {
    file() {
      return {
        save: async () => {
          throw failure;
        },
      };
    },
  };

  await assert.rejects(
    archiveAuditRecord({
      bucket,
      auditId: "audit-123",
      eventId: "event-456",
      eventTime: "2026-01-01T00:00:00Z",
      data: { action: "ROLE_CHANGE" },
    }),
    failure
  );
});
