import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { resolveTargets } from "./targets.js";

const siteDir = join("fixtures", "sample-site");

test("resolveTargets returns HTML files in a directory in sorted order", async () => {
  assert.deepEqual(await resolveTargets(siteDir), [
    join(siteDir, "about.html"),
    join(siteDir, "index.html"),
  ]);
});

test("resolveTargets returns a single file unchanged", async () => {
  const file = join(siteDir, "index.html");
  assert.deepEqual(await resolveTargets(file), [file]);
});
