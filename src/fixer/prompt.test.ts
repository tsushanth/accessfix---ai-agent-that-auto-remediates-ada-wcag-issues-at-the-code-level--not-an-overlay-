import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFixPrompt } from "./prompt.js";
import type { Violation } from "../types.js";

const html = '<!doctype html>\n<html>\n<body><img src="logo.png"></body>\n</html>\n';

const imgViolation: Violation = {
  ruleId: "img-alt",
  wcagRef: "WCAG 1.1.1",
  severity: "error",
  message: "Image is missing alt text.",
  selector: "img",
  snippet: '<img src="logo.png">',
};

const langViolation: Violation = {
  ruleId: "html-lang",
  wcagRef: "WCAG 3.1.1",
  severity: "error",
  message: "Document is missing a lang attribute.",
  selector: "html",
  snippet: "<html>",
};

test("buildFixPrompt formats a single violation as a numbered entry", () => {
  const prompt = buildFixPrompt(html, [imgViolation]);
  assert.ok(
    prompt.includes(
      '1. [img-alt] WCAG 1.1.1\n   Image is missing alt text.\n   Element: <img src="logo.png">',
    ),
  );
});

test("buildFixPrompt numbers multiple violations in order, separated by a blank line", () => {
  const prompt = buildFixPrompt(html, [imgViolation, langViolation]);
  const first = '1. [img-alt] WCAG 1.1.1\n   Image is missing alt text.\n   Element: <img src="logo.png">';
  const second = "2. [html-lang] WCAG 3.1.1\n   Document is missing a lang attribute.\n   Element: <html>";
  assert.ok(prompt.includes(`${first}\n\n${second}`));
});

test("buildFixPrompt appends the original HTML verbatim at the end", () => {
  const prompt = buildFixPrompt(html, [imgViolation]);
  assert.ok(prompt.endsWith(`Original HTML:\n\n${html}`));
});

test("buildFixPrompt places the violation list after its heading and before the original HTML", () => {
  const prompt = buildFixPrompt(html, [imgViolation]);
  const heading = prompt.indexOf("Violations to fix:");
  const entry = prompt.indexOf("1. [img-alt]");
  const original = prompt.indexOf("Original HTML:");
  assert.ok(heading >= 0 && entry > heading && original > entry);
});

test("buildFixPrompt constrains the model to markup fixes and HTML-only output", () => {
  const prompt = buildFixPrompt(html, [imgViolation]);
  assert.match(prompt, /Fix ONLY the listed violations/);
  assert.match(prompt, /never suggest a JavaScript overlay/);
  assert.match(prompt, /Return ONLY the complete corrected HTML document/);
});

test("buildFixPrompt includes the page title fix instruction", () => {
  const prompt = buildFixPrompt(html, [imgViolation]);
  assert.match(prompt, /missing or empty page title/);
});

test("buildFixPrompt handles an empty violation list without numbered entries", () => {
  const prompt = buildFixPrompt(html, []);
  assert.ok(prompt.includes("Violations to fix:\n\n\n\nReturn ONLY"));
  assert.doesNotMatch(prompt, /^1\. \[/m);
});
