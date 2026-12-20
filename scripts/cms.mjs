#!/usr/bin/env node
/**
 * CLI helper for wadiara.org.il SiteDO CMS content, drafts, cache and agent submissions.
 * Zero external dependencies — uses Node 20+ built-in fetch and child_process only.
 *
 * Commands:
 *   export [out.json]        Export live `cms` + `cms_drafts` over public HTTPS.
 *   list-drafts              List open drafts in `cms_drafts` (use `--json` for raw JSON).
 *   pull-cache               Save live `cms` to `.cms-cache.json` for `CMS_OFFLINE=1` dev/builds.
 *   draft-set                Create or update a draft in `cms_drafts` via `kitshn op site.rows_mutate`.
 *   submit                   Propose a section update into `cms_submissions` (via `kitshn` CLI or `CMS_SUBMIT_TOKEN`).
 */

import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const DEFAULT_ORIGIN = (process.env.CMS_ORIGIN || "https://wadiara.yarden-zamir.com").replace(/\/+$/, "");
const DEFAULT_CARD_ID = process.env.KITSHN_CARD_ID || "app-wadiara-org-il-1502521768-prod";
const CMS_COLLECTION = "cms";
const DRAFTS_COLLECTION = "cms_drafts";
const SUBMISSIONS_COLLECTION = "cms_submissions";
const MANIFEST_ROW_ID = "manifest";
const DRAFT_ROW_PREFIX = "draft-";
const DRAFT_SECTION_PREFIX = "dsec-";
const SCHEMA_VERSION = 1;
const MAX_SECTION_BYTES = 240 * 1024;
const MAX_LIST_PAGES = 20;
const TIMEOUT_MS = 20_000;
const KNOWN_SECTIONS = new Set(["site", "pages", "categories", "businesses", "events"]);
const DRAFT_ID_RE = /^[a-z0-9][a-z0-9-]{0,39}$/;
const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost", "[::1]"]);
const URL_CONTROLS = /[\u0000-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028\u2029\u2060\uFEFF]/;
const KITSHN_INSTALL_URL = "https://kitshn.com/install/";

const isPlainObject = (v) => Boolean(v) && typeof v === "object" && !Array.isArray(v);

function die(message, code = 1) {
  process.stderr.write(`error: ${message}\n`);
  process.exit(code);
}

function usage() {
  process.stdout.write(`Usage: node scripts/cms.mjs <command> [options]

Commands:
  export [out.json]        Export live cms + cms_drafts over public HTTPS (stdout if omitted)
  list-drafts [--json]     List open drafts in cms_drafts
  pull-cache [--out file] [--draft slug]
                           Save live cms to .cms-cache.json for offline dev (CMS_OFFLINE=1)
  draft-set --id <slug> [--title "<title>"] [--section <sec> --file <json>]
            [--preview-url <url>] [--pr <num>] [--branch <name>]
                           Create or update a draft in cms_drafts (requires kitshn CLI)
  submit --draft <slug> --section <sec> --file <json> [--note "<note>"] [--title "<title>"]
                           Submit a draft proposal to cms_submissions (kitshn CLI or CMS_SUBMIT_TOKEN)

Global options / env:
  --origin <url>           CMS site origin (default: CMS_ORIGIN or ${DEFAULT_ORIGIN})
  --card <cardId>          kitshn card ID (default: KITSHN_CARD_ID or ${DEFAULT_CARD_ID})
`);
}

function parseArgs(argv) {
  const positionals = [];
  const flags = Object.create(null);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        flags[arg.slice(2, eq)] = arg.slice(eq + 1);
      } else {
        const key = arg.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags[key] = next;
          i++;
        } else {
          flags[key] = true;
        }
      }
    } else if (arg === "-h") {
      flags.help = true;
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, flags };
}

function sanitizeOrigin(raw) {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text || URL_CONTROLS.test(text) || text.includes("\\")) return null;
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.username || url.password || !url.hostname) return null;
  if (url.protocol === "https:") return url.origin;
  if (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname.toLowerCase())) return url.origin;
  return null;
}

function sanitizePreviewUrl(raw) {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text || URL_CONTROLS.test(text) || text.includes("\\")) return null;
  let url;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (url.username || url.password || !url.hostname) return null;
  if (url.protocol === "https:") return url.href;
  if (url.protocol === "http:" && LOCAL_HOSTS.has(url.hostname.toLowerCase())) return url.href;
  return null;
}

function validateDraftId(id) {
  if (typeof id !== "string" || !DRAFT_ID_RE.test(id)) {
    die(`Invalid draft id "${id}". Must match [a-z0-9][a-z0-9-]{0,39}.`);
  }
  return id;
}

function validateSection(sec) {
  if (typeof sec !== "string" || !KNOWN_SECTIONS.has(sec)) {
    die(`Unknown section "${sec}". Expected one of: ${[...KNOWN_SECTIONS].join(", ")}.`);
  }
  return sec;
}

function readSectionJson(filePath, sectionId) {
  let raw;
  try {
    raw = readFileSync(resolve(filePath), "utf8");
  } catch (err) {
    die(`Could not read "${filePath}": ${err.message}`);
  }
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    die(`Invalid JSON in "${filePath}": ${err.message}`);
  }
  const bytes = Buffer.byteLength(JSON.stringify(parsed), "utf8");
  if (bytes > MAX_SECTION_BYTES) {
    die(`Section "${sectionId}" payload is ${Math.ceil(bytes / 1024)} KiB, exceeding the 240 KiB safe limit.`);
  }
  return parsed;
}

function stamp() {
  const rand = randomBytes(6).toString("hex").slice(0, 10);
  return `${Date.now().toString(36)}-${rand}`;
}

function newDraftSectionKey(draftId, sectionId) {
  const dSlug = draftId.slice(0, 18).replace(/-+$/g, "") || "d";
  const sSlug = sectionId.replace(/[^A-Za-z0-9_-]+/g, "_").slice(0, 16).replace(/[-_]+$/g, "") || "s";
  return `${DRAFT_SECTION_PREFIX}${dSlug}-${sSlug}-${stamp()}`.slice(0, 64);
}

function extractValue(row) {
  if (!row || !isPlainObject(row)) return undefined;
  const data = row.data;
  if (data === null || data === undefined) return undefined;
  if (isPlainObject(data) && Object.hasOwn(data, "value")) return data.value;
  return data;
}

function normalizeManifest(value) {
  const v = isPlainObject(value) ? value : {};
  const sections = {};
  if (isPlainObject(v.sections)) {
    for (const [id, key] of Object.entries(v.sections)) {
      if (id && typeof key === "string" && key) sections[id] = key;
    }
  }
  return {
    version: typeof v.version === "number" && Number.isFinite(v.version) ? v.version : 0,
    updatedAt: typeof v.updatedAt === "string" ? v.updatedAt : null,
    sections,
  };
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { accept: "application/json" },
      signal: controller.signal,
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      throw new Error(`GET ${url} failed with HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchRow(origin, collection, id) {
  return fetchJson(`${origin}/_kitshn/data/${encodeURIComponent(collection)}/${encodeURIComponent(id)}`);
}

async function listCollection(origin, collection) {
  const rows = [];
  let cursor = null;
  for (let page = 0; page < MAX_LIST_PAGES; page++) {
    const qs = new URLSearchParams({ limit: "200" });
    if (cursor) qs.set("cursor", cursor);
    const res = await fetchJson(`${origin}/_kitshn/data/${encodeURIComponent(collection)}?${qs.toString()}`);
    if (!res || !Array.isArray(res.rows)) break;
    rows.push(...res.rows);
    if (!res.cursor || res.cursor === cursor) break;
    cursor = res.cursor;
  }
  return rows;
}

async function fetchLiveCms(origin) {
  async function readWithManifest(manifestRow) {
    const manifest = normalizeManifest(manifestRow?.data);
    const content = {};
    let missing = 0;
    const entries = await Promise.all(
      Object.entries(manifest.sections).map(async ([secId, rowId]) => [secId, await fetchRow(origin, CMS_COLLECTION, rowId)]),
    );
    for (const [secId, row] of entries) {
      const value = extractValue(row);
      if (value !== undefined) content[secId] = value;
      else missing++;
    }
    return { manifest, content, missing };
  }

  let manifestRow = await fetchRow(origin, CMS_COLLECTION, MANIFEST_ROW_ID);
  if (!manifestRow) {
    throw new Error(`Manifest row not found at ${origin}/_kitshn/data/${CMS_COLLECTION}/${MANIFEST_ROW_ID}`);
  }
  let live = await readWithManifest(manifestRow);
  if (live.missing > 0) {
    const again = await fetchRow(origin, CMS_COLLECTION, MANIFEST_ROW_ID);
    if (again && again.revision !== manifestRow.revision) {
      manifestRow = again;
      live = await readWithManifest(again);
    }
  }
  return {
    manifest: live.manifest,
    manifestRevision: typeof manifestRow.revision === "string" ? manifestRow.revision : null,
    content: live.content,
  };
}

async function fetchDraftsResolved(origin) {
  const allRows = await listCollection(origin, DRAFTS_COLLECTION);
  const byId = new Map(allRows.filter((r) => r && typeof r.id === "string").map((r) => [r.id, r]));
  const metaRows = allRows.filter(
    (r) => typeof r?.id === "string" && r.id.startsWith(DRAFT_ROW_PREFIX) && DRAFT_ID_RE.test(r.id.slice(DRAFT_ROW_PREFIX.length)),
  );
  const drafts = [];
  for (const row of metaRows) {
    const id = row.id.slice(DRAFT_ROW_PREFIX.length);
    const data = isPlainObject(row.data) ? row.data : {};
    const sections = {};
    if (isPlainObject(data.sections)) {
      for (const [secId, val] of Object.entries(data.sections)) {
        if (secId && secId !== "__proto__" && val !== undefined) sections[secId] = val;
      }
    }
    const sectionKeys = {};
    if (isPlainObject(data.sectionKeys)) {
      for (const [secId, key] of Object.entries(data.sectionKeys)) {
        if (secId && secId !== "__proto__" && typeof key === "string" && key) sectionKeys[secId] = key;
      }
    }
    for (const [secId, key] of Object.entries(sectionKeys)) {
      const secRow = byId.get(key) ?? (await fetchRow(origin, DRAFTS_COLLECTION, key));
      const val = extractValue(secRow);
      if (val !== undefined) sections[secId] = val;
    }
    const updatedAt =
      typeof data.updatedAt === "string" && data.updatedAt
        ? data.updatedAt
        : typeof row.updatedAt === "number"
          ? new Date(row.updatedAt).toISOString()
          : "";
    drafts.push({
      id,
      rowId: row.id,
      title: typeof data.title === "string" && data.title.trim() ? data.title.trim() : id,
      baseRevision: typeof data.baseRevision === "string" && data.baseRevision ? data.baseRevision : null,
      schemaVersion: typeof data.schemaVersion === "number" ? data.schemaVersion : SCHEMA_VERSION,
      code: isPlainObject(data.code) ? data.code : null,
      sectionIds: Object.keys(sections).sort(),
      sectionKeys,
      sections,
      updatedAt,
      revision: typeof row.revision === "string" ? row.revision : null,
      version: typeof row.version === "number" ? row.version : 0,
    });
  }
  drafts.sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : b.updatedAt < a.updatedAt ? -1 : a.id.localeCompare(b.id)));
  return drafts;
}

function ensureKitshnCli() {
  try {
    execFileSync("kitshn", ["--version"], { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
  } catch (err) {
    if (err && err.code === "ENOENT") {
      die(`kitshn CLI is not installed on PATH. Install it first: ${KITSHN_INSTALL_URL}`);
    }
    die(`Could not run kitshn CLI: ${err.message}`);
  }
}

function runRowsMutate(payload) {
  let stdout;
  try {
    stdout = execFileSync("kitshn", ["op", "site.rows_mutate", "--input", "-"], {
      input: JSON.stringify(payload),
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      maxBuffer: 10 * 1024 * 1024,
    });
  } catch (err) {
    const detail = (err.stderr || err.stdout || err.message || "").toString().trim();
    throw new Error(`kitshn op site.rows_mutate failed: ${detail}`);
  }
  try {
    return JSON.parse(stdout);
  } catch {
    return { raw: stdout.trim() };
  }
}

function writeJsonFile(outPath, value) {
  const abs = resolve(outPath);
  mkdirSync(dirname(abs), { recursive: true });
  writeFileSync(abs, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  return abs;
}

async function cmdExport(origin, outPath) {
  const [live, drafts] = await Promise.all([fetchLiveCms(origin), fetchDraftsResolved(origin)]);
  const payload = {
    format: "wadiara-cms-backup-v1",
    siteOrigin: origin,
    exportedAt: new Date().toISOString(),
    manifestRevision: live.manifestRevision,
    manifest: live.manifest,
    content: live.content,
    drafts,
  };
  if (outPath) {
    const abs = writeJsonFile(outPath, payload);
    const secCount = Object.keys(live.content).length;
    process.stdout.write(
      `Exported ${secCount} live sections (rev ${live.manifestRevision ?? "none"}) and ${drafts.length} drafts to ${abs}\n`,
    );
  } else {
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
  }
}

async function cmdListDrafts(origin, asJson) {
  const drafts = await fetchDraftsResolved(origin);
  if (asJson) {
    process.stdout.write(
      `${JSON.stringify(
        drafts.map(({ sections: _sections, ...summary }) => summary),
        null,
        2,
      )}\n`,
    );
    return;
  }
  if (!drafts.length) {
    process.stdout.write(`No open drafts on ${origin}.\n`);
    return;
  }
  for (const d of drafts) {
    const secs = d.sectionIds.length ? d.sectionIds.join(", ") : "(no sections)";
    const preview = d.code?.previewUrl ? `  pr-preview=${d.code.previewUrl}` : "";
    const pr = d.code?.pullRequest ? `  pr=#${d.code.pullRequest}` : "";
    process.stdout.write(
      `${d.id}\t${d.title}\t[${secs}]\t${d.updatedAt || "-"}\t${origin}/?draft=${d.id}${pr}${preview}\n`,
    );
  }
}

async function cmdPullCache(origin, outPath, draftId) {
  const live = await fetchLiveCms(origin);
  let content = live.content;
  let draftMeta = null;
  if (draftId) {
    validateDraftId(draftId);
    const drafts = await fetchDraftsResolved(origin);
    const found = drafts.find((d) => d.id === draftId);
    if (!found) die(`Draft "${draftId}" was not found on ${origin}.`);
    content = { ...content, ...found.sections };
    draftMeta = { id: found.id, revision: found.revision, sectionIds: found.sectionIds };
  }
  const cachePayload = {
    siteOrigin: origin,
    fetchedAt: new Date().toISOString(),
    manifestRevision: live.manifestRevision,
    manifest: live.manifest,
    ...(draftMeta ? { draft: draftMeta } : {}),
    content,
  };
  const target = outPath || ".cms-cache.json";
  const abs = writeJsonFile(target, cachePayload);
  process.stdout.write(
    `Saved live CMS cache (${Object.keys(content).length} sections, rev ${live.manifestRevision ?? "none"}) to ${abs}\n`,
  );
}

async function cmdDraftSet(origin, cardId, flags) {
  const draftId = validateDraftId(flags.id);
  const hasSection = flags.section !== undefined || flags.file !== undefined;
  let sectionId = null;
  let sectionValue = null;
  if (hasSection) {
    sectionId = validateSection(flags.section);
    if (typeof flags.file !== "string" || !flags.file) die("--file <json> is required with --section.");
    sectionValue = readSectionJson(flags.file, sectionId);
  }

  let codePatch = null;
  if (flags["preview-url"] !== undefined || flags.pr !== undefined || flags.branch !== undefined) {
    codePatch = {};
    if (flags["preview-url"] !== undefined) {
      const safe = sanitizePreviewUrl(String(flags["preview-url"]));
      if (!safe) die("--preview-url must use https:// (or http://127.0.0.1 / http://localhost).");
      codePatch.previewUrl = safe;
    }
    if (flags.pr !== undefined) {
      const pr = Number(flags.pr);
      if (!Number.isInteger(pr) || pr <= 0) die("--pr must be a positive integer.");
      codePatch.pullRequest = pr;
    }
    if (flags.branch !== undefined) {
      const branch = String(flags.branch).trim();
      if (!branch) die("--branch cannot be empty.");
      codePatch.branch = branch;
    }
  }

  if (!hasSection && !codePatch && typeof flags.title !== "string") {
    die("Provide --section <sec> --file <json>, --title \"...\", or --preview-url / --pr / --branch.");
  }

  ensureKitshnCli();

  const rowId = `${DRAFT_ROW_PREFIX}${draftId}`;
  const [manifestRow, existing] = await Promise.all([
    fetchRow(origin, CMS_COLLECTION, MANIFEST_ROW_ID).catch(() => null),
    fetchRow(origin, DRAFTS_COLLECTION, rowId).catch(() => null),
  ]);
  const liveRevision = typeof manifestRow?.revision === "string" ? manifestRow.revision : null;
  const existingData = isPlainObject(existing?.data) ? existing.data : null;
  const prevSectionKeys = isPlainObject(existingData?.sectionKeys) ? existingData.sectionKeys : {};
  const prevInline = isPlainObject(existingData?.sections) ? existingData.sections : {};

  let newSectionKey = null;
  if (sectionId !== null) {
    newSectionKey = newDraftSectionKey(draftId, sectionId);
    runRowsMutate({
      cardId,
      collection: DRAFTS_COLLECTION,
      action: "create",
      id: newSectionKey,
      data: { draftId, sectionId, value: sectionValue },
    });
  }

  const now = new Date().toISOString();
  const title =
    typeof flags.title === "string" && flags.title.trim()
      ? flags.title.trim()
      : typeof existingData?.title === "string" && existingData.title.trim()
        ? existingData.title.trim()
        : draftId;

  let result;
  try {
    if (!existing || !existingData) {
      const data = {
        id: draftId,
        title,
        baseRevision: liveRevision,
        schemaVersion: SCHEMA_VERSION,
        ...(codePatch ? { code: codePatch } : {}),
        sectionKeys: newSectionKey && sectionId ? { [sectionId]: newSectionKey } : {},
        updatedAt: now,
      };
      result = runRowsMutate({
        cardId,
        collection: DRAFTS_COLLECTION,
        action: "create",
        id: rowId,
        data,
      });
    } else {
      const patch = { id: draftId, title, updatedAt: now };
      if (newSectionKey && sectionId) {
        patch.sectionKeys = { [sectionId]: newSectionKey };
        if (Object.hasOwn(prevInline, sectionId)) {
          const remaining = Object.keys(prevInline).filter((k) => k !== sectionId);
          patch.sections = remaining.length ? { [sectionId]: null } : null;
        }
      }
      if (codePatch) {
        const mergedCode = { ...(isPlainObject(existingData.code) ? existingData.code : {}), ...codePatch };
        patch.code = mergedCode;
      }
      const ifVersion = typeof existing.revision === "string" && existing.revision ? existing.revision : existing.version;
      result = runRowsMutate({
        cardId,
        collection: DRAFTS_COLLECTION,
        action: "patch",
        id: rowId,
        patch,
        ...(ifVersion !== undefined && ifVersion !== null ? { ifVersion } : {}),
      });
    }
  } catch (err) {
    if (newSectionKey) {
      try {
        runRowsMutate({ cardId, collection: DRAFTS_COLLECTION, action: "delete", id: newSectionKey });
      } catch {
        // Best-effort cleanup of newly created section row on metadata write failure.
      }
    }
    throw err;
  }

  // Best-effort retire superseded section row for the updated section.
  const oldKey = sectionId && typeof prevSectionKeys[sectionId] === "string" ? prevSectionKeys[sectionId] : null;
  if (oldKey && oldKey !== newSectionKey) {
    try {
      runRowsMutate({ cardId, collection: DRAFTS_COLLECTION, action: "delete", id: oldKey });
    } catch {
      // Unreferenced row is harmless and can be retired later.
    }
  }

  const nextRev = result?.row?.revision ?? result?.row?.version ?? "updated";
  process.stdout.write(`Draft "${draftId}" saved (${nextRev}).\nPreview: ${origin}/?draft=${draftId}\n`);
}

async function cmdSubmit(origin, cardId, flags) {
  const draftId = validateDraftId(flags.draft);
  const sectionId = validateSection(flags.section);
  if (typeof flags.file !== "string" || !flags.file) die("--file <json> is required.");
  const sectionValue = readSectionJson(flags.file, sectionId);
  const note = typeof flags.note === "string" ? flags.note.trim() : "";
  const title = typeof flags.title === "string" && flags.title.trim() ? flags.title.trim() : draftId;

  const manifestRow = await fetchRow(origin, CMS_COLLECTION, MANIFEST_ROW_ID).catch(() => null);
  const baseRevision = typeof manifestRow?.revision === "string" ? manifestRow.revision : null;

  const payload = {
    draftId,
    title,
    baseRevision,
    schemaVersion: SCHEMA_VERSION,
    ...(note ? { note } : {}),
    sections: { [sectionId]: sectionValue },
  };

  const token = process.env.CMS_SUBMIT_TOKEN?.trim();
  if (token) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${origin}/_kitshn/in/submit`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (!res.ok) {
        die(`POST ${origin}/_kitshn/in/submit failed with HTTP ${res.status}.`);
      }
      process.stdout.write(`Submission sent for draft "${draftId}" (section "${sectionId}").\nReview in: ${origin}/admin/#drafts\n`);
    } finally {
      clearTimeout(timer);
    }
    return;
  }

  ensureKitshnCli();
  const res = runRowsMutate({
    cardId,
    collection: SUBMISSIONS_COLLECTION,
    action: "create",
    data: payload,
  });
  const rowId = res?.row?.id ?? "created";
  process.stdout.write(
    `Submission "${rowId}" created in ${SUBMISSIONS_COLLECTION} for draft "${draftId}" (section "${sectionId}").\nReview in: ${origin}/admin/#drafts\n`,
  );
}

async function main() {
  const { positionals, flags } = parseArgs(process.argv.slice(2));
  const [command, ...rest] = positionals;
  if (!command || flags.help || command === "help") {
    usage();
    process.exit(0);
  }

  const origin = sanitizeOrigin(typeof flags.origin === "string" ? flags.origin : DEFAULT_ORIGIN);
  if (!origin) die(`Invalid origin "${flags.origin || DEFAULT_ORIGIN}". Use https:// or localhost.`);
  const cardId = typeof flags.card === "string" && flags.card.trim() ? flags.card.trim() : DEFAULT_CARD_ID;

  switch (command) {
    case "export":
      await cmdExport(origin, rest[0] || (typeof flags.out === "string" ? flags.out : null));
      break;
    case "list-drafts":
      await cmdListDrafts(origin, Boolean(flags.json));
      break;
    case "pull-cache":
      await cmdPullCache(
        origin,
        typeof flags.out === "string" ? flags.out : rest[0] || null,
        typeof flags.draft === "string" ? flags.draft : null,
      );
      break;
    case "draft-set":
      await cmdDraftSet(origin, cardId, flags);
      break;
    case "submit":
      await cmdSubmit(origin, cardId, flags);
      break;
    default:
      usage();
      die(`Unknown command "${command}".`);
  }
}

main().catch((err) => {
  die(err instanceof Error ? err.message : String(err));
});
