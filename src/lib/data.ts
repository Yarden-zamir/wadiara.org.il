/**
 * Build-time authoritative CMS content loader.
 *
 * Reads live published content directly from SiteDO (`/_kitshn/data/cms`) via `kitshn-cms/fetch`, with optional
 * draft overlay (`CMS_DRAFT_ID`), PR preview upload URL rewriting (`CMS_PREVIEW=1` or `GITHUB_EVENT_NAME=pull_request`),
 * and offline fixture/cache loading (`CMS_FIXTURE_FILE` or `CMS_OFFLINE=1` reading `.cms-cache.json`).
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { rewriteUploadUrls } from "kitshn-cms/drafts";
import { fetchLiveCmsContent } from "kitshn-cms/fetch";
import { mergeStore, type CmsManifest, type CmsStore } from "kitshn-cms/hydrate";
import { CMS_LOCALES, defaults, sections, type CmsContent } from "./cmsConfig";
import { visibleBusinesses, visibleEvents } from "./content";
import type { Business, Category, Lang, Pages, Site, WadiEvent } from "./types";

export * from "./content";

const DEFAULT_CMS_ORIGIN = "https://wadiara.yarden-zamir.com";
const siteOrigin = (process.env.CMS_ORIGIN || DEFAULT_CMS_ORIGIN).replace(/\/+$/, "");
const isPreview = process.env.CMS_PREVIEW === "1" || process.env.GITHUB_EVENT_NAME === "pull_request";
const draftId = process.env.CMS_DRAFT_ID?.trim() || undefined;
const fixtureFile = process.env.CMS_FIXTURE_FILE?.trim() || undefined;
const offline = process.env.CMS_OFFLINE === "1";

interface LoadedBuildContent {
  content: CmsContent;
  /**
   * The manifest safe to embed as `<meta name="kcms-built-manifest">`: non-null only for a complete live fetch without a
   * draft overlay on a non-preview build. Offline caches, fixtures and preview builds never claim to match live content.
   */
  builtManifest: CmsManifest | null;
  manifestRevision: string | null;
}

function loadFixtureFile(filePath: string): LoadedBuildContent {
  const raw = JSON.parse(readFileSync(filePath, "utf8")) as Record<string, unknown>;
  const nestedCms = raw.cms && typeof raw.cms === "object" ? (raw.cms as Record<string, unknown>) : null;
  const source = (
    raw.content && typeof raw.content === "object"
      ? raw.content
      : raw.sections && typeof raw.sections === "object"
        ? raw.sections
        : nestedCms?.content && typeof nestedCms.content === "object"
          ? nestedCms.content
          : raw
  ) as CmsStore;
  let merged = mergeStore(defaults as unknown as CmsStore, source);
  if (isPreview) merged = rewriteUploadUrls(merged, siteOrigin) as CmsStore;
  const manifestRevision =
    typeof raw.manifestRevision === "string"
      ? raw.manifestRevision
      : typeof nestedCms?.manifestRevision === "string"
        ? nestedCms.manifestRevision
        : null;
  // An offline cache or fixture may be stale or partial, so it never vouches for live content via builtManifest.
  return { content: merged as unknown as CmsContent, builtManifest: null, manifestRevision };
}

async function loadBuildContent(): Promise<LoadedBuildContent> {
  if (fixtureFile) {
    return loadFixtureFile(resolve(fixtureFile));
  }
  if (offline) {
    const cwdCache = resolve(".cms-cache.json");
    const repoCache = new URL("../../.cms-cache.json", import.meta.url);
    const cachePath = existsSync(cwdCache) ? cwdCache : existsSync(repoCache) ? repoCache : null;
    if (!cachePath) {
      throw new Error('CMS_OFFLINE=1 requires .cms-cache.json. Run "npm run cms -- pull-cache" first.');
    }
    return loadFixtureFile(typeof cachePath === "string" ? cachePath : cachePath.pathname);
  }
  const fetched = await fetchLiveCmsContent({
    siteOrigin,
    collection: "cms",
    draftsCollection: "cms_drafts",
    draftId,
    rewriteUploadsOrigin: isPreview ? siteOrigin : undefined,
    defaults: defaults as unknown as CmsStore,
    sections,
    locales: [...CMS_LOCALES],
  });
  if (fetched.manifestRevision === null) {
    throw new Error(`Live CMS manifest not found at ${siteOrigin}/_kitshn/data/cms/manifest. Check CMS_ORIGIN or seed SiteDO first.`);
  }
  return {
    content: fetched.content as unknown as CmsContent,
    builtManifest: !isPreview && fetched.complete ? fetched.builtManifest : null,
    manifestRevision: fetched.manifestRevision,
  };
}

const loaded = await loadBuildContent();

/** Metadata about the authoritative CMS snapshot used for this build. */
export const cmsBuildMeta = {
  builtManifest: loaded.builtManifest,
  manifestRevision: loaded.manifestRevision,
  isPreview,
} as const;

/** The authoritative content snapshot for this build. Published CMS edits also hydrate in the browser. */
export const site: Site = loaded.content.site;
export const pages: Pages = loaded.content.pages;
export const categories: Category[] = loaded.content.categories.items;
export const businesses: Business[] = loaded.content.businesses.items;
export const events: WadiEvent[] = loaded.content.events.items;

/** The eight attraction categories with an original icon of their own; "other" is listed in the directory only. */
export const mainCategories = categories.filter((c) => c.slug !== "other");

export const categoryOf = (slug: string): Category | undefined => categories.find((c) => c.slug === slug);

export const businessesFor = (lang: Lang): Business[] => visibleBusinesses(businesses, lang);
export const eventsFor = (lang: Lang): WadiEvent[] => visibleEvents(events, lang);

export function countsFor(lang: Lang): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const b of businessesFor(lang)) counts[b.category] = (counts[b.category] ?? 0) + 1;
  return counts;
}

export const brandName = (lang: Lang): string =>
  lang === "ar" ? site.brand.nameAr?.trim() || site.brand.nameHe : site.brand.nameHe;
export const tagline = (lang: Lang): string =>
  lang === "ar" ? site.brand.taglineAr?.trim() || site.brand.taglineHe : site.brand.taglineHe;
