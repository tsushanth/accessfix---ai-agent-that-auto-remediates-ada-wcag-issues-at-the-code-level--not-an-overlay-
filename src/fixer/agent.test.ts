import { test } from "node:test";
import assert from "node:assert/strict";
import { validateFixedHtml } from "./agent.js";

const original =
  '<!doctype html>\n<html lang="en">\n<head><title>Demo</title></head>\n<body>\n<img src="a.png">\n<p>Hello world, some content here.</p>\n</body>\n</html>\n';

test("validateFixedHtml accepts a normal fixed document", () => {
  const fixed = original.replace('<img src="a.png">', '<img src="a.png" alt="Logo">');
  assert.doesNotThrow(() => validateFixedHtml(original, fixed));
});

test("validateFixedHtml rejects a document missing its closing </html>", () => {
  const truncated = original.slice(0, original.indexOf("</html>"));
  assert.throws(() => validateFixedHtml(original, truncated), /<\/html>/);
});

test("validateFixedHtml rejects a document missing its closing </body>", () => {
  const truncated = original.replace("</body>", "");
  assert.throws(() => validateFixedHtml(original, truncated), /<\/body>/);
});

test("validateFixedHtml rejects empty output", () => {
  assert.throws(() => validateFixedHtml(original, "   \n"), /empty/);
});

test("validateFixedHtml rejects output under half the original length", () => {
  const fragmentOriginal = "<p>" + "x".repeat(200) + "</p>";
  assert.throws(() => validateFixedHtml(fragmentOriginal, "<p>xx</p>"), /50%/);
});
