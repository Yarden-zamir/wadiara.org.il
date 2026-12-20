import { execFileSync } from "node:child_process";

/**
 * The git commit part of the service worker's cache VERSION (src/pages/sw.js.ts), combined there with the live
 * CMS manifest revision. Never a clock: rebuilding the same commit against the same CMS revision gives a
 * byte-identical /sw.js, or kitshn refuses a rerun's publish.
 */
export function buildCommit() {
  try {
    const commit = execFileSync("git", ["rev-parse", "--short=10", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    if (/^[0-9a-f]{7,40}$/.test(commit)) return commit;
  } catch {
    // No git checkout.
  }
  return "src";
}
