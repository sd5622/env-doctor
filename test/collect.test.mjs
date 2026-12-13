import test from "node:test";
import assert from "node:assert/strict";
import { collect } from "../lib/collect.mjs";
import { renderText, renderJson } from "../lib/render.mjs";

test("collect returns a well formed report", () => {
  const r = collect();
  assert.equal(r.tool, "env-doctor");
  assert.ok(Array.isArray(r.checks));
  assert.ok(r.checks.length >= 5, "expects a meaningful number of checks");
  for (const c of r.checks) {
    assert.equal(typeof c.id, "string");
    assert.equal(typeof c.title, "string");
    assert.ok(["ok", "warn", "fail"].includes(c.state), `bad state: ${c.state}`);
  }
});

test("summary counts match the check list", () => {
  const r = collect();
  const count = (s) => r.checks.filter((c) => c.state === s).length;
  assert.deepEqual(r.summary, { ok: count("ok"), warn: count("warn"), fail: count("fail") });
});

test("check ids are unique", () => {
  const r = collect();
  const ids = r.checks.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("renderers produce output", () => {
  const r = collect();
  assert.ok(renderText(r).includes("env-doctor"));
  assert.doesNotThrow(() => JSON.parse(renderJson(r)));
});

test("report is JSON serialisable", () => {
  assert.ok(JSON.stringify(collect()).length > 100);
});
