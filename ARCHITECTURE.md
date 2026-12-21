# Architecture — wadiara.org.il (מרבד ירוק — ואדי עארה)

Static bilingual RTL (Hebrew default at `/`, Arabic at `/ar/`) Astro 7 site deployed as a kitshn Active Site, powered by [kitshn-cms](https://github.com/Yarden-zamir/kitshn-cms) with `SiteDO` + R2 as the single authoritative source of truth.

## Single Source of Truth (`SiteDO` + R2)

No mutable site content JSON lives in Git (`src/data/` does not exist).

- **Live store (`cms` collection):** Atomic `manifest` row pointing to immutable `sec-<section>-<stamp>` rows (`<= 240 KiB` safe cap under kitshn's `256 KiB` row limit) for the 5 sections: `site`, `pages`, `categories`, `businesses` (~167 KiB raw; ~138.9 KiB once dead `legacyPaths`/`hasAr` fields are stripped, leaving headroom for ~58+ additional places under the 240 KiB cap), `events`. Read: `view`; write: `control`.
- **Versioned public drafts (`cms_drafts` collection):** `draft-<slug>` metadata rows referencing immutable `dsec-<slug>-<sec>-<stamp>` section rows (plus optional inline small-section patches). Read: `view` (indexed on `id`); write: `control`. Visiting `/?draft=<slug>` overlays the draft without touching the live site or `sessionStorage` cache.
- **Agent draft submissions (`cms_submissions` collection):** Pending section proposals (indexed on `draftId`, `control`-gated) reviewed and merged into drafts from `/admin/#drafts`.
- **Media (`uploads`):** Uploaded photos live in R2 at `/_kitshn/uploads/<id>` and are stored as root-relative paths so custom-domain moves and PR preview rewriting stay clean.
- **Build-time fetch (`src/lib/data.ts`):** Uses `fetchLiveCmsContent` from `kitshn-cms/fetch` against `CMS_ORIGIN` (default `https://wadiara.yarden-zamir.com`), with optional `CMS_DRAFT_ID`, offline cache/fixture support (`CMS_FIXTURE_FILE` or `CMS_OFFLINE=1` reading `.cms-cache.json`), and upload URL rewriting on preview builds (`CMS_PREVIEW=1` or `GITHUB_EVENT_NAME=pull_request`).
- **Automated backups:** `.github/workflows/cms-backup.yml` runs daily at 03:00 UTC and on `workflow_dispatch` with `contents: read`, exporting `cms` + `cms_drafts` via `node scripts/cms.mjs export cms-backup.json` into a 90-day Actions artifact.

## Cross-Origin PR Preview Bridge

Pull request builds run on isolated preview hosts (`pr-<num>-wadiara.yarden-zamir.com`, placed in the `Public apps` room via `previews: { suggest: { room: "Public apps" } }` in `kitshn.recipe.ts`) with no production `SiteDO` or cookies:

- `astro.config.mjs` sets `PUBLIC_CMS_PREVIEW="1"` whenever `CMS_PREVIEW=1` or `GITHUB_EVENT_NAME=pull_request`; `src/lib/cmsConfig.ts` also enables `previewMode` on any `pr-<num>-*` hostname.
- `src/lib/data.ts` builds the PR preview from live production content and rewrites `/_kitshn/uploads/...` to the production origin so images load cleanly.
- Opened standalone, a preview page skips `SiteDO` reads/writes and shows a quiet banner linking to `https://wadiara.yarden-zamir.com/admin/` (and `/admin/` on a preview host points editors to the production Studio).
- Linked to a draft (`code.previewUrl`) and opened in the production Studio's **Live Preview** pane, `connectPreviewReceiver` validates `event.origin` against the explicit `TRUSTED_PREVIEW_ORIGINS` allowlist (never `"*"`) and `event.source === window.parent`, rewrites upload URLs to `baseOrigin`, and patches the DOM live (`reason: "preview"`).

## Visual Identity

Restores and modernizes the Green Tapestry (מרבד ירוק / النسيج الأخضر) brand:
- **Palette:** Primary olive green `#678044`, deep olive arabesque header `#4E6530`, warm buttercup slogan bar `#F4EEA9`, warm sage-stone surface `#EFF2E8` / `#E2E5D8`, charcoal-olive ink `#33382E`, dark arabesque footer `#3F423B`, plus the 8 attraction categories' original badge colors.
- **Static graphics & migrated legacy photos in `public/images/` (160 files):** Circular trilingual crest logo, olive arabesque top pattern, charcoal arabesque footer pattern, illustrated Wadi Ara map, 6 panoramic hero banners, 8 category icons, and content-hashed legacy place/event/partner/gallery photos. Newly uploaded photos live in R2 at `/_kitshn/uploads/<id>`.
- **Typography:** `Alef` + `Heebo` for Hebrew, `Cairo` / `Noto Sans Arabic` for Arabic.

## Routes

- **Hebrew (default, RTL):**
  - `/` — Home (panoramic hero slideshow, buttercup slogan bar, upcoming events panel, 8 category cards with live counts, search box, featured places grid, YouTube facade, illustrated Wadi Ara map, contact form)
  - `/attractions/`, `/attractions/<category>/`, `/attractions/<category>/<slug>/` — Searchable/filterable directory (places with photos first, then photo-less ones, each in CMS order; the HE/AR language switch carries valid `?q=`/`?cat=` to the other directory), category listings and business detail pages (gallery lightbox, description, facts, contact links, Google Maps / Waze navigation, related places)
  - `/events/`, `/events/<slug>/` — Tours, Ramadan nights and festivals
  - `/ramadan/`, `/gallery/`, `/about/`, `/partners/`, `/municipalities/`, `/contact/`, `/accessibility/`
- **Arabic (`/ar/`, RTL):** Full Arabic mirror of every public route. Hebrew lists items without `arOnly`; Arabic lists all items, falling back to Hebrew text where Arabic is empty.
- **Fallback & CMS-added items:** `404.html` renders in Hebrew or Arabic by URL and dynamically mounts categories, places or events added in `SiteDO` since the last build (`src/scripts/newItemPage.ts`). kitshn serves it only to document requests (`Sec-Fetch-Dest: document`); the Service Worker's forwarded fetch gets a bare `404 text/plain`, so `/sw.js` answers such misses with its precached `/404.html` (status 404) and never stores a not-found page under the missed path.
- **Navigation links:** `mapLinks()` in `src/lib/content.ts` (used by `BizInfo.astro` and `cmsRender.ts`) omits Google Maps / Waze for missing, `0,0` and legacy import placeholder coordinates (`isPlaceholderCoords`: `32.484427, 35.010069` and `32.517127, 35.148529`, within `1e-5`), until real coordinates are entered in the CMS.
- **Owner Studio:** `/admin/` (`noindex`) mounts `kitshn-cms` Content Studio, Drafts/Submissions manager, Settings and Inquiries inbox.
- **Legacy redirects:** `public/_redirects` maps legacy WordPress Hebrew and Arabic URLs with `301`.

## Stack & Performance

- Astro `^7.5.2`, Vite 8, Tailwind CSS `^4.3.5`, TypeScript `^7.1.2` + `@astrojs/ts-content-mapper`, `kitshn-cms` pinned to `#048e5ae4fa252c24956fef5cc21de8b7f3601e1e` (`css-what` override `^8.1.0` for 0 `npm audit` vulnerabilities).
- `kitshn-cms` authoritative mode (`authoritative: true`, `storage: { kind: "collection", collection: "cms" }`, `drafts`, `trustedPreviewOrigins`, `productionAdminUrl`, `previewMode`), embedded build manifest (`<meta name="kcms-built-manifest">`, only from a complete live fetch on a non-preview build; never from `CMS_OFFLINE`/`CMS_FIXTURE_FILE`) for zero section fetches when live matches built HTML, SWR `sessionStorage` cache for live overrides (bypassed on `?draft=` and `previewMode`), lazy browser HEIC→WebP upload conversion, split CSS (`kitshn-cms/widgets.css` on public pages, `kitshn-cms/styles.css` + `kitshn-cms/editor` lazy-loaded only for signed-in owners, `?draft=`, or `previewMode`), discreet footer login (`כניסת מנהל` / `دخول الإدارة`) to `/_kitshn/login?next=<current page>`; Studio CSS rejects on error or after 10s and retries once, and the editor never mounts unstyled.
- Asset & navigation performance: `public/_headers` long-lived `Cache-Control` rules for `/_astro/*`, `/images/*` and `/favicon.*`, non-render-blocking Google Fonts (`preload` + `media="print" onload`), LCP hero slide preload with deferred `data-src` slides (`i > 0`), Astro hover `prefetch`, Chrome Speculation Rules prerendering, and deterministic `/sw.js` Service Worker (`VERSION` = git commit SHA + `cmsBuildMeta.manifestRevision`) delaying `PRECACHE` by 3000ms + idle, fetching 1 URL at a time (top HE/AR pages, brand graphics and `/404.html`), serving `/404.html` for HTML misses kitshn answers with a non-HTML `404`, and strictly bypassing `/_kitshn/*`, `/cdn-cgi/*`, `/admin/*`, `/sw.js`, `?draft=*`, and all query-string HTML requests (skipped in `previewMode` and `?draft=`).

## Code Map

- `src/lib/cmsConfig.ts` — Schema for `site`, `pages`, `categories`, `businesses`, `events` and `inquiries`, plus empty `createEmptyStore` defaults, `TRUSTED_PREVIEW_ORIGINS`, `PRODUCTION_ADMIN_URL` and `isPreviewMode()`. Never imports `src/lib/data.ts`.
- `src/lib/data.ts` — Build-time loader using `fetchLiveCmsContent` (or `CMS_FIXTURE_FILE` / `.cms-cache.json`) and exporting typed data plus `cmsBuildMeta`.
- `src/lib/types.ts`, `content.ts`, `i18n.ts`, `speed.ts`, `icons.ts` — Shared build + browser helpers.
- `src/views/*.astro`, `src/components/*.astro` — Page views and components rendered for `he` and `ar` by `src/pages/` and `src/pages/ar/`.
- `src/scripts/cmsBoot.ts`, `cmsRender.ts`, `adminStudio.ts`, `directory.ts`, `newItemPage.ts`, `contactForm.ts`, `nav.ts`, `strings.ts` — Client hydration, live `postMessage` preview rendering, directory filtering and HE/AR count wording (`directoryCount`/`placesCount` in `src/lib/i18n.ts`, preserving `?draft=`), mobile drawer scroll lock (`html.menu-open`), 404 new-item mounting, Studio entrypoint and serialized page strings.
- `src/pages/sw.js.ts` + `build-version.mjs` — Deterministic Service Worker generator.
- `scripts/cms.mjs` — Zero-dependency CLI for `export`, `list-drafts`, `pull-cache`, `draft-set` and `submit`.
