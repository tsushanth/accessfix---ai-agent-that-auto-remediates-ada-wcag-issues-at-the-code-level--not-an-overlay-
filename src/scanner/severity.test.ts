import { test } from "node:test";
import assert from "node:assert/strict";
import { countBlocking, isSeverity } from "./severity.js";
import type { Violation } from "../types.js";

function v(severity: Violation["severity"]): Violation {
  return { ruleId: "r", wcagRef: "x", severity, message: "", selector: "", snippet: "" };
}

const mixed = [v("error"), v("warning"), v("warning")];

test("countBlocking at warning level counts errors and warnings", () => {
  assert.equal(countBlocking(mixed, "warning"), 3);
});

test("countBlocking at error level ignores warnings", () => {
  assert.equal(countBlocking(mixed, "error"), 1);
  assert.equal(countBlocking([v("warning")], "error"), 0);
});

test("isSeverity accepts only known levels", () => {
  assert.ok(isSeverity("error"));
  assert.ok(isSeverity("warning"));
  assert.ok(!isSeverity("info"));
});
