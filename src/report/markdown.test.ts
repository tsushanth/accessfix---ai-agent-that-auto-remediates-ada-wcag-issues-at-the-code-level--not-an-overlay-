import { test } from "node:test";
import assert from "node:assert/strict";
import { buildMarkdownReport, introducedViolations } from "./markdown.js";
import { rules } from "../scanner/rules.js";
import type { ScanResult } from "../types.js";

const sampleViolation = {
  ruleId: "missing-alt-text",
  wcagRef: "WCAG 2.2 SC 1.1.1 (Non-text Content)",
  severity: "error" as const,
  message: "<img> is missing an alt attribute.",
  selector: "img",
  snippet: "<img>",
};

test("buildMarkdownReport reports remaining violations when fix is incomplete", () => {
  const before: ScanResult = { file: "index.html", violations: [sampleViolation] };
  const after: ScanResult = { file: "index.html", violations: [sampleViolation] };
  const report = buildMarkdownReport(before, after, "diff --git a/index.html b/index.html");

  assert.ok(report.includes("Before: 1 violation(s)"));
  assert.ok(report.includes("After: 1 violation(s)"));
  assert.ok(report.includes("Some violations remain"));
});

test("buildMarkdownReport reports success when all violations are fixed", () => {
  const before: ScanResult = { file: "index.html", violations: [sampleViolation] };
  const after: ScanResult = { file: "index.html", violations: [] };
  const report = buildMarkdownReport(before, after, "diff --git a/index.html b/index.html");

  assert.ok(report.includes("After: 0 violation(s)"));
  assert.ok(report.includes("All violations detected by AccessFix's checks were fixed"));
  assert.ok(!report.includes("All flagged violations fixed"));
  assert.ok(report.includes("No new violations were introduced by the fix."));
  assert.ok(!report.includes("Warning: the fix introduced"));
});

const headingViolation = {
  ruleId: "heading-order",
  wcagRef: "WCAG 2.2 SC 1.3.1 (Info and Relationships)",
  severity: "warning" as const,
  message: "Heading level skipped from h1 to h3.",
  selector: "h3",
  snippet: "<h3>",
};

test("introducedViolations returns only after-violations whose ruleId+selector is new", () => {
  const sameRuleOtherSelector = { ...sampleViolation, selector: "img:nth-of-type(2)" };
  const before: ScanResult = { file: "index.html", violations: [sampleViolation] };
  const after: ScanResult = {
    file: "index.html",
    violations: [sampleViolation, headingViolation, sameRuleOtherSelector],
  };

  assert.deepEqual(introducedViolations(before, after), [headingViolation, sameRuleOtherSelector]);
  assert.deepEqual(introducedViolations(before, { file: "index.html", violations: [] }), []);
});

test("buildMarkdownReport lists violations introduced by the fix and warns in the summary", () => {
  const before: ScanResult = { file: "index.html", violations: [sampleViolation] };
  const after: ScanResult = { file: "index.html", violations: [headingViolation] };
  const report = buildMarkdownReport(before, after, "");

  assert.ok(report.includes("Warning: the fix introduced 1 new violation(s)"));
  const section = report.indexOf("### Introduced by fix");
  assert.ok(section > report.indexOf("### After"));
  assert.ok(report.indexOf("**heading-order**", section) > section);
  assert.ok(report.includes("1 violation(s) not present before the fix"));
});

test("buildMarkdownReport includes the line when a violation has one", () => {
  const before: ScanResult = { file: "index.html", violations: [{ ...sampleViolation, line: 12 }] };
  const after: ScanResult = { file: "index.html", violations: [{ ...sampleViolation, line: 14 }] };
  const report = buildMarkdownReport(before, after, "");

  assert.ok(report.includes("   - Selector: `img`\n   - Line: 12"));
  assert.ok(report.includes("   - Line: 14"));
  assert.ok(report.indexOf("Line: 12") < report.indexOf("Line: 14"));
});

test("buildMarkdownReport includes a Scope section with the actual rule count", () => {
  const before: ScanResult = { file: "index.html", violations: [sampleViolation] };
  for (const after of [before, { file: "index.html", violations: [] }]) {
    const report = buildMarkdownReport(before, after, "");
    const scope = report.indexOf("## Scope");
    assert.ok(scope > report.indexOf("## Summary"));
    assert.ok(scope < report.indexOf("### Before"));
    assert.ok(report.includes(`This report covers ${rules.length} automated rules.`));
    assert.ok(report.includes("Automated checks cover only part of WCAG 2.2"));
    assert.ok(report.includes("A manual review (keyboard, screen reader, content) is still needed"));
  }
});

test("buildMarkdownReport omits the line when it is unknown", () => {
  const before: ScanResult = { file: "index.html", violations: [sampleViolation] };
  const report = buildMarkdownReport(before, before, "");

  assert.ok(!report.includes("Line:"));
});
