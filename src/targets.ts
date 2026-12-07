import { readdir, stat } from "node:fs/promises";
import { extname, join } from "node:path";

const HTML_EXTENSIONS = new Set([".html", ".htm"]);

/**
 * Resolve a CLI path argument to the HTML files it refers to.
 * A file returns [path]; a directory is walked recursively and its
 * .html/.htm files are returned in sorted order.
 */
export async function resolveTargets(path: string): Promise<string[]> {
  const info = await stat(path);
  if (!info.isDirectory()) return [path];

  const entries = await readdir(path, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile() && HTML_EXTENSIONS.has(extname(e.name).toLowerCase()))
    .map((e) => join(e.parentPath, e.name))
    .sort();
}
