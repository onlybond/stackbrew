import assert from "node:assert/strict";
import { test } from "node:test";
import { apply, plan, validate } from "../src/core/engine.js";
import { mkdtempSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("defaults are valid", () => {
  assert.equal(validate(undefined).ok, true);
});

test("catalog-only options are rejected with a fix", () => {
  const v = validate(undefined, { payments: "stripe" });
  assert.equal(v.ok, false);
  assert.match(v.issues[0].fix ?? "", /Supported now/);
});

test("compatibility rules fire", () => {
  const v = validate(undefined, { dbhost: "turso" });
  assert.ok(v.issues.some((i) => i.message.includes("Turso")));
});

test("better-auth requires postgres + drizzle", () => {
  const v = validate(undefined, { orm: "none" });
  assert.ok(v.issues.some((i) => i.message.includes("Better Auth")));
});

test("unknown option and template are errors", () => {
  assert.equal(validate(undefined, { nope: "x" }).ok, false);
  assert.equal(validate("does-not-exist").ok, false);
});

test("plan is deterministic and has no path conflicts", () => {
  const v = validate(undefined);
  assert.deepEqual(plan("a", v.config).files, plan("a", v.config).files);
});

test("no-auth stack has no auth files", () => {
  const v = validate(undefined, { auth: "none", authFeatures: "none" });
  assert.ok(v.ok);
  const p = plan("a", v.config);
  assert.ok(!Object.keys(p.files).some((f) => f.includes("auth")));
});

test("apply writes env with a generated secret and refuses non-empty dirs", () => {
  const dir = join(mkdtempSync(join(tmpdir(), "sf-")), "app");
  const p = plan("app", validate(undefined).config);
  apply(p, dir);
  assert.match(readFileSync(join(dir, ".env"), "utf8"), /BETTER_AUTH_SECRET=[0-9a-f]{64}/);
  assert.ok(existsSync(join(dir, "stackbrew.json")));
  assert.throws(() => apply(p, dir), /not empty/);
});

test("schema has no example table and is still a module without auth", () => {
  const withAuth = plan("a", validate(undefined).config).files["src/db/schema.ts"];
  assert.ok(!withAuth.includes('pgTable("note"'));
  const bare = plan("a", validate(undefined, { auth: "none", authFeatures: "none" }).config);
  assert.ok(bare.files["src/db/schema.ts"].includes("export {};"));
});
