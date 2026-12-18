import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

/**
 * The service worker's cache VERSION (src/pages/sw.js.ts): the commit plus a hash of src/data/*.json. Never a clock:
 * rebuilding the same commit must give a byte-identical /sw.js, or kitshn refuses a rerun's publish.
 */
export function buildVersion() {
  const dir = new URL("./src/data/", import.meta.url);
  const hash = createHash("sha256");
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".json")).sort()) {
    hash.update(name);
    hash.update(readFileSync(new URL(name, dir)));
  }
  const data = hash.digest("hex").slice(0, 10);
  try {
    const commit = execFileSync("git", ["rev-parse", "--short=10", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (/^[0-9a-f]{7,40}$/.test(commit)) return `${commit}-${data}`;
  } catch {
    // No git checkout: the content hash alone.
  }
  return `src-${data}`;
}
