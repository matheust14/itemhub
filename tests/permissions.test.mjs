import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/core/security/permissions.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 },
});
const permissionModule = await import(
  `data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`
);
const { can, normalizeRole, isAppRole } = permissionModule;

test("viewer and user retain least-privilege actions", () => {
  assert.equal(can("VIEWER", "view"), true);
  assert.equal(can("VIEWER", "create"), false);
  assert.equal(can("USER", "create"), true);
  assert.equal(can("USER", "edit"), true);
  assert.equal(can("USER", "delete"), false);
});

test("moderator and admin retain their administrative boundaries", () => {
  assert.equal(can("MODERATOR", "manageTaxonomy"), true);
  assert.equal(can("MODERATOR", "viewAudit"), false);
  assert.equal(can("ADMIN", "approveUsers"), true);
  assert.equal(can("ADMIN", "viewAudit"), true);
  assert.equal(can("ADMIN", "manageAdmins"), false);
  assert.equal(can("SUPER_ADMIN", "manageAdmins"), true);
});

test("unknown roles safely normalize to viewer", () => {
  assert.equal(isAppRole("admin"), true);
  assert.equal(isAppRole("owner"), false);
  assert.equal(normalizeRole("owner"), "VIEWER");
  assert.equal(can("owner", "delete"), false);
});
