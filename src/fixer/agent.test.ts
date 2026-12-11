import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";
import type { Violation } from "../types.js";
import { fixHtml, validateFixedHtml } from "./agent.js";
import { buildFixPrompt } from "./prompt.js";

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

const violations: Violation[] = [
  {
    ruleId: "img-alt",
    wcagRef: "1.1.1",
    severity: "error",
    message: "Image is missing alt text",
    selector: "img",
    snippet: '<img src="a.png">',
  },
];

const fixedDoc = original.replace('<img src="a.png">', '<img src="a.png" alt="Logo">');

/** Run fixHtml with a fake API key and a stubbed messages.create (no network). */
async function withStubbedApi<T>(
  t: TestContext,
  response: { content: unknown[]; stop_reason: string | null },
  run: (calls: () => { arguments: unknown[] }[]) => Promise<T>,
): Promise<T> {
  const previousKey = process.env.ANTHROPIC_API_KEY;
  process.env.ANTHROPIC_API_KEY = "test-key";
  t.after(() => {
    if (previousKey === undefined) delete process.env.ANTHROPIC_API_KEY;
    else process.env.ANTHROPIC_API_KEY = previousKey;
  });
  const mock = t.mock.method(
    Anthropic.Messages.prototype,
    "create",
    (async () => response) as unknown as Anthropic.Messages["create"],
  );
  return run(() => mock.mock.calls as unknown as { arguments: unknown[] }[]);
}

test("fixHtml throws a clear error when ANTHROPIC_API_KEY is not set", async (t) => {
  const previousKey = process.env.ANTHROPIC_API_KEY;
  delete process.env.ANTHROPIC_API_KEY;
  t.after(() => {
    if (previousKey !== undefined) process.env.ANTHROPIC_API_KEY = previousKey;
  });
  const mock = t.mock.method(Anthropic.Messages.prototype, "create");
  await assert.rejects(fixHtml(original, violations), /ANTHROPIC_API_KEY is not set/);
  assert.equal(mock.mock.callCount(), 0);
});

test("fixHtml returns the fixed HTML and sends the fix prompt", async (t) => {
  await withStubbedApi(
    t,
    { content: [{ type: "text", text: fixedDoc }], stop_reason: "end_turn" },
    async (getCalls) => {
      const result = await fixHtml(original, violations);
      assert.equal(result, fixedDoc.trim());
      const calls = getCalls();
      assert.equal(calls.length, 1);
      const body = calls[0].arguments[0] as { max_tokens: number; messages: { role: string; content: string }[] };
      assert.equal(body.max_tokens, 8192);
      assert.equal(body.messages.length, 1);
      assert.equal(body.messages[0].role, "user");
      assert.equal(body.messages[0].content, buildFixPrompt(original, violations));
    },
  );
});

test("fixHtml strips ```html code fences from the response", async (t) => {
  await withStubbedApi(
    t,
    { content: [{ type: "text", text: "```html\n" + fixedDoc.trim() + "\n```\n" }], stop_reason: "end_turn" },
    async () => {
      assert.equal(await fixHtml(original, violations), fixedDoc.trim());
    },
  );
});

test("fixHtml strips bare ``` code fences from the response", async (t) => {
  await withStubbedApi(
    t,
    { content: [{ type: "text", text: "```\n" + fixedDoc.trim() + "\n```" }], stop_reason: "end_turn" },
    async () => {
      assert.equal(await fixHtml(original, violations), fixedDoc.trim());
    },
  );
});

test("fixHtml uses the first text block when other block types come first", async (t) => {
  await withStubbedApi(
    t,
    {
      content: [
        { type: "tool_use", id: "x", name: "noop", input: {} },
        { type: "text", text: fixedDoc },
      ],
      stop_reason: "end_turn",
    },
    async () => {
      assert.equal(await fixHtml(original, violations), fixedDoc.trim());
    },
  );
});

test("fixHtml throws when the response has no text content", async (t) => {
  await withStubbedApi(t, { content: [], stop_reason: "end_turn" }, async () => {
    await assert.rejects(fixHtml(original, violations), /no text content/);
  });
});

test("fixHtml throws when the response was truncated at max_tokens", async (t) => {
  await withStubbedApi(
    t,
    { content: [{ type: "text", text: fixedDoc }], stop_reason: "max_tokens" },
    async () => {
      await assert.rejects(fixHtml(original, violations), /truncated/);
    },
  );
});

test("fixHtml rejects output that fails validation", async (t) => {
  const truncated = fixedDoc.slice(0, fixedDoc.indexOf("</html>"));
  await withStubbedApi(
    t,
    { content: [{ type: "text", text: truncated }], stop_reason: "end_turn" },
    async () => {
      await assert.rejects(fixHtml(original, violations), /<\/html>/);
    },
  );
});
