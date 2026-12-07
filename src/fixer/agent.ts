import Anthropic from "@anthropic-ai/sdk";
import type { Violation } from "../types.js";
import { buildFixPrompt } from "./prompt.js";

const MODEL = "claude-sonnet-4-5-20250929";

function stripCodeFences(text: string): string {
  const fenced = /^```(?:html)?\s*\n([\s\S]*?)\n```\s*$/.exec(text.trim());
  return fenced ? fenced[1] : text.trim();
}

export async function fixHtml(html: string, violations: Violation[]): Promise<string> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Copy .env.example to .env and add your key — the AI fix step requires it.",
    );
  }

  const client = new Anthropic({ apiKey });
  const prompt = buildFixPrompt(html, violations);

  const response = await client.messages.create({
    model: MODEL,
    max_tokens: 8192,
    messages: [{ role: "user", content: prompt }],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Agent response contained no text content.");
  }

  if (response.stop_reason === "max_tokens") {
    throw new Error(
      "Agent response was truncated (hit the output token limit). The page is too large to fix in one pass; no files were written.",
    );
  }

  const fixed = stripCodeFences(textBlock.text);
  validateFixedHtml(html, fixed);
  return fixed;
}

/**
 * Sanity-check the agent's output so a truncated or empty response is never
 * written as the "fixed" file. Throws with a descriptive message on failure.
 */
export function validateFixedHtml(original: string, fixed: string): void {
  if (fixed.trim().length === 0) {
    throw new Error("Agent returned empty HTML; no files were written.");
  }
  for (const tag of ["</html>", "</body>"]) {
    if (original.toLowerCase().includes(tag) && !fixed.toLowerCase().includes(tag)) {
      throw new Error(
        `Agent output is missing the closing ${tag} tag that the original had — it looks truncated; no files were written.`,
      );
    }
  }
  if (fixed.length < original.length * 0.5) {
    throw new Error(
      `Agent output is less than 50% of the original length (${fixed.length} vs ${original.length} chars) — it looks truncated; no files were written.`,
    );
  }
}
