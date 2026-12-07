import { test } from "node:test";
import assert from "node:assert/strict";
import { parseArgs } from "./cli.js";

test("parseArgs reads command and file without --json", () => {
  assert.deepEqual(parseArgs(["scan", "a.html"]), {
    command: "scan",
    filePath: "a.html",
    json: false,
  });
});

test("parseArgs accepts --json in any position", () => {
  const expected = { command: "check", filePath: "a.html", json: true };
  assert.deepEqual(parseArgs(["check", "a.html", "--json"]), expected);
  assert.deepEqual(parseArgs(["--json", "check", "a.html"]), expected);
});

test("parseArgs leaves missing arguments undefined", () => {
  assert.deepEqual(parseArgs([]), { command: undefined, filePath: undefined, json: false });
});
