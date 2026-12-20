// /sw.js: the service worker that makes public pages open from the device. src/scripts/cmsBoot.ts registers it.
//
// It never answers for kitshn or Cloudflare Access: requests to /_kitshn/ (login, logout, data, uploads, live),
// /cdn-cgi/, /admin, /sw.js, draft previews (?draft=...), other origins, non-GET methods, ranges and event streams
// are bypassed directly, and any query-string HTML request (such as directory ?q=/&cat=...) goes straight to the
// network without caching.
//
// - /_astro/* (content-hashed bundles) and /images/* (content-hashed photos): cache first, in a cache that outlives
//   deploys.
// - Public HTML: the cached copy answers at once while the network refreshes it (stale-while-revalidate). Only a plain
//   200 from this origin is kept, so redirects and not-found pages are never stored. Owner edits do not depend on it:
//   kitshn-cms checks the published manifest on every page load (caching immutable section rows in sessionStorage).
// - Each build has its own page cache, named by a deterministic VERSION: the git commit SHA plus the live CMS
//   manifest revision from SiteDO (or a content hash for offline/fixture builds; never a clock). Rebuilding the same
//   commit against the same CMS revision gives a byte-identical /sw.js, so a rerun publishes the same files.
import { createHash } from "node:crypto";
import type { APIRoute } from "astro";
import { businesses, categories, cmsBuildMeta, events, pages, site } from "../lib/data";

export const prerender = true;

const TOP = ["/", "/attractions/", "/events/", "/ramadan/", "/about/", "/partners/", "/gallery/", "/contact/"];

/** Top Hebrew and Arabic pages, the brand graphics and the first hero slide, warmed after the first visit. */
const PRECACHE = [
  ...TOP,
  ...TOP.map((path) => (path === "/" ? "/ar/" : `/ar${path}`)),
  site.brand.logo.src,
  site.brand.headerPattern.src,
  site.brand.footerPattern.src,
  ...(pages.home.slides[0] ? [pages.home.slides[0].src] : []),
].filter((u): u is string => typeof u === "string" && u.startsWith("/") && !u.startsWith("/_kitshn/"));

function contentVersion(): string {
  const rev = cmsBuildMeta.manifestRevision?.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 16);
  if (rev) return rev;
  return createHash("sha256")
    .update(JSON.stringify({ site, pages, categories, businesses, events }))
    .digest("hex")
    .slice(0, 10);
}

// The parts of the service worker scope this file uses (the project compiles against the DOM library).
interface ExtendableEvent extends Event {
  waitUntil(promise: Promise<unknown>): void;
}
interface FetchEvent extends ExtendableEvent {
  readonly request: Request;
  respondWith(response: Promise<Response>): void;
}
interface MessageEventLike extends ExtendableEvent {
  readonly data: unknown;
}
interface WorkerScope {
  readonly location: Location;
  skipWaiting(): Promise<void>;
  readonly clients: { claim(): Promise<void> };
  addEventListener(type: "install" | "activate", listener: (event: ExtendableEvent) => void): void;
  addEventListener(type: "message", listener: (event: MessageEventLike) => void): void;
  addEventListener(type: "fetch", listener: (event: FetchEvent) => void): void;
}

function worker(version: string, precache: readonly string[]): void {
  const sw = self as unknown as WorkerScope;
  const PAGES = `wadiara-pages-${version}`;
  const ASSETS = "wadiara-assets-v1";
  const MAX_ASSETS = 400;
  const BATCH = 1;

  const isAsset = (path: string) => path.startsWith("/_astro/") || path.startsWith("/images/");
  const bypass = (request: Request, url: URL) =>
    request.method !== "GET" ||
    url.origin !== sw.location.origin ||
    url.pathname === "/_kitshn" ||
    url.pathname.startsWith("/_kitshn/") ||
    url.pathname === "/cdn-cgi" ||
    url.pathname.startsWith("/cdn-cgi/") ||
    url.pathname === "/admin" ||
    url.pathname.startsWith("/admin/") ||
    url.pathname === "/sw.js" ||
    url.searchParams.has("draft") ||
    request.headers.has("range") ||
    (request.headers.get("accept") ?? "").includes("text/event-stream");
  const isHtml = (request: Request) => request.mode === "navigate" || (request.headers.get("accept") ?? "").includes("text/html");
  const storable = (response: Response) => {
    if (response.status !== 200 || response.type !== "basic" || response.redirected) return false;
    const cacheControl = response.headers.get("cache-control") ?? "";
    return !/no-store|private/i.test(cacheControl) && response.headers.get("vary") !== "*";
  };
  // A page is stored by its path alone, so the same page fetched by a link and by a prefetch shares one entry.
  const pageKey = (url: URL) => new Request(url.origin + url.pathname);

  async function trim(cache: Cache): Promise<void> {
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - MAX_ASSETS; i++) await cache.delete(keys[i]!);
  }

  async function assetFirst(request: Request, event: FetchEvent): Promise<Response> {
    const cache = await caches.open(ASSETS);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (storable(response)) event.waitUntil(cache.put(request, response.clone()).then(() => trim(cache), () => {}));
    return response;
  }

  async function page(request: Request, url: URL, event: FetchEvent): Promise<Response> {
    const cache = await caches.open(PAGES);
    const key = pageKey(url);
    const cached = await cache.match(key);
    const refresh = fetch(request).then((response) => {
      if (storable(response)) event.waitUntil(cache.put(key, response.clone()).catch(() => {}));
      else if (response.status === 404 || response.status === 410) event.waitUntil(cache.delete(key).catch(() => false));
      return response;
    });
    if (cached) {
      event.waitUntil(refresh.then(() => {}, () => {}));
      return cached;
    }
    return refresh;
  }

  async function warm(urls: readonly string[]): Promise<void> {
    const conn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (conn?.saveData) return;
    const pages = await caches.open(PAGES);
    const assets = await caches.open(ASSETS);
    for (let i = 0; i < urls.length; i += BATCH) {
      await Promise.all(
        urls.slice(i, i + BATCH).map(async (path) => {
          const url = new URL(path, sw.location.origin);
          const asset = isAsset(url.pathname);
          const cache = asset ? assets : pages;
          const key = asset ? new Request(url.href) : pageKey(url);
          if (await cache.match(key)) return;
          try {
            const response = await fetch(url.href, { credentials: "same-origin", priority: "low" } as RequestInit);
            if (storable(response)) await cache.put(key, response);
          } catch {
            // Offline or interrupted: the page is fetched when the visitor opens it.
          }
        }),
      );
    }
  }

  sw.addEventListener("install", () => {
    void sw.skipWaiting();
  });

  sw.addEventListener("activate", (event) => {
    event.waitUntil(
      (async () => {
        for (const name of await caches.keys()) {
          if (name.startsWith("wadiara-pages-") && name !== PAGES) await caches.delete(name);
        }
        await sw.clients.claim();
      })(),
    );
  });

  // One warm-up at a time: a first install sends the request twice (after registering and on taking control).
  let warming: Promise<void> | null = null;
  sw.addEventListener("message", (event) => {
    if ((event.data as { type?: unknown } | null)?.type !== "PRECACHE") return;
    warming ??= warm(precache).finally(() => (warming = null));
    event.waitUntil(warming);
  });

  sw.addEventListener("fetch", (event) => {
    const { request } = event;
    const url = new URL(request.url);
    if (bypass(request, url)) return;
    if (isAsset(url.pathname)) {
      event.respondWith(assetFirst(request, event));
      return;
    }
    // Any HTML request with a query string (?draft=..., directory ?q=/&cat=...) goes straight to the network.
    if (isHtml(request) && !url.search) event.respondWith(page(request, url, event));
  });
}

export const GET: APIRoute = () => {
  const version = `${__BUILD_COMMIT__}-${contentVersion()}`;
  const body = `"use strict";\nconst VERSION = ${JSON.stringify(version)};\n(${worker.toString()})(VERSION, ${JSON.stringify(PRECACHE)});\n`;
  return new Response(body, { headers: { "Content-Type": "application/javascript; charset=utf-8" } });
};
