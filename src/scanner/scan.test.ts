import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { scanFile, scanHtml } from "./scan.js";

let dir: string;

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "accessfix-scan-"));
});

after(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function writeHtml(name: string, html: string): Promise<string> {
  const path = join(dir, name);
  await writeFile(path, html, "utf8");
  return path;
}

test("scanFile returns no violations for an accessible document", async () => {
  const path = await writeHtml(
    "clean.html",
    `<!doctype html><html lang="en"><head><title>Home</title></head><body><h1>Hi</h1><img src="a.jpg" alt="A cat"></body></html>`,
  );
  const result = await scanFile(path);
  assert.equal(result.file, path);
  assert.deepEqual(result.violations, []);
});

test("scanFile reports violations found in the file", async () => {
  const path = await writeHtml(
    "bad.html",
    `<html><head><title>T</title></head><body><img src="a.jpg"></body></html>`,
  );
  const ids = (await scanFile(path)).violations.map((v) => v.ruleId);
  assert.ok(ids.includes("missing-alt-text"));
  assert.ok(ids.includes("document-lang"));
});

test("scanFile matches scanHtml on the same content", async () => {
  const html = `<html lang="en"><body><input type="text" name="q"></body></html>`;
  const path = await writeHtml("same.html", html);
  assert.deepEqual(await scanFile(path), scanHtml(path, html));
});

test("scanFile reads the file as UTF-8", async () => {
  const path = await writeHtml(
    "utf8.html",
    `<html lang="ja"><head><title>こんにちは</title></head><body><img src="a.jpg" alt="猫"></body></html>`,
  );
  const ids = (await scanFile(path)).violations.map((v) => v.ruleId);
  assert.ok(!ids.includes("missing-alt-text"));
  assert.ok(!ids.includes("document-title"));
});

test("scanFile handles an empty file without throwing", async () => {
  const path = await writeHtml("empty.html", "");
  const result = await scanFile(path);
  assert.equal(result.file, path);
  assert.ok(Array.isArray(result.violations));
});

test("scanFile rejects when the file does not exist", async () => {
  await assert.rejects(scanFile(join(dir, "missing.html")), { code: "ENOENT" });
});

test("scanFile rejects when the path is a directory", async () => {
  await assert.rejects(scanFile(dir), { code: "EISDIR" });
});
