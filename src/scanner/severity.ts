import type { Violation } from "../types.js";

export type Severity = Violation["severity"];

const RANK: Record<Severity, number> = { warning: 1, error: 2 };

export function isSeverity(value: string): value is Severity {
  return Object.hasOwn(RANK, value);
}

/** Count violations whose severity is at or above the given threshold. */
export function countBlocking(violations: Violation[], level: Severity): number {
  return violations.filter((v) => RANK[v.severity] >= RANK[level]).length;
}
