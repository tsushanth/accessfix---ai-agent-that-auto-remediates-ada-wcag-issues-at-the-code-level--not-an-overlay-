import type { ScanResult, Violation } from "../types.js";
import { rules } from "../scanner/rules.js";

const violationKey = (v: Violation): string => `${v.ruleId}\u0000${v.selector}`;

/**
 * Violations in `after` whose ruleId+selector key does not appear in `before`, i.e. likely introduced by the fix.
 * Heuristic: selectors are not guaranteed unique, so some introduced violations can be missed or wrongly flagged.
 */
export function introducedViolations(before: ScanResult, after: ScanResult): Violation[] {
  const beforeKeys = new Set(before.violations.map(violationKey));
  return after.violations.filter((v) => !beforeKeys.has(violationKey(v)));
}

function violationRows(violations: Violation[]): string {
  return violations
    .map((v, i) => `${i + 1}. **${v.ruleId}** — ${v.wcagRef}\n   - ${v.message}\n   - Selector: \`${v.selector}\`${v.line !== undefined ? `\n   - Line: ${v.line}` : ""}`)
    .join("\n");
}

function violationSection(title: string, result: ScanResult): string {
  if (result.violations.length === 0) {
    return `### ${title}\n\nNo violations found.\n`;
  }
  return `### ${title}\n\n${result.violations.length} violation(s) found:\n\n${violationRows(result.violations)}\n`;
}

function introducedSection(introduced: Violation[]): string {
  if (introduced.length === 0) {
    return "### Introduced by fix\n\nNo new violations were introduced by the fix.\n";
  }
  return `### Introduced by fix\n\n${introduced.length} violation(s) not present before the fix:\n\n${violationRows(introduced)}\n`;
}

/** Human-readable before/after report — the artifact a small business owner or agency would see in place of a real PR description. */
export function buildMarkdownReport(before: ScanResult, after: ScanResult, diffText: string): string {
  const introduced = introducedViolations(before, after);
  const introducedWarning =
    introduced.length > 0
      ? `\n- ⚠️ Warning: the fix introduced ${introduced.length} new violation(s) — review before shipping`
      : "";
  return `# AccessFix Report — ${before.file}

## Summary

- Before: ${before.violations.length} violation(s)
- After: ${after.violations.length} violation(s)
- Status: ${after.violations.length === 0 ? "✅ All violations detected by AccessFix's checks were fixed" : "⚠️ Some violations remain"}${introducedWarning}

## Scope

This report covers ${rules.length} automated rules. Automated checks cover only part of WCAG 2.2, so a passing result is not full WCAG conformance. A manual review (keyboard, screen reader, content) is still needed before claiming conformance.

${violationSection("Before", before)}

${violationSection("After", after)}

${introducedSection(introduced)}

## Diff

\`\`\`diff
${diffText}
\`\`\`
`;
}
