# wadiara.org.il

Bilingual RTL static Astro 7 site for מרבד ירוק — ואדי עארה (النسيج الأخضر — وادي عارة), deployed as a kitshn Active Site with `kitshn-cms`.

- **Live origin:** `https://wadiara.yarden-zamir.com` (also serves `https://wadiara.org.il` once DNS moves)
- **kitshn card ID:** `app-wadiara-org-il-1502521768-prod`
- **Languages:** Hebrew default at `/`, Arabic at `/ar/` (both `dir="rtl"`). Arabic falls back to Hebrew when empty; `arOnly` items appear only on `/ar/`.
- **Detailed operational procedures:** read [.claude/skills/wadiara-site/SKILL.md](.claude/skills/wadiara-site/SKILL.md).
- **References:** [kitshn install instructions](https://kitshn.com/install/) · [kitshn-cms docs](https://github.com/Yarden-zamir/kitshn-cms)

## Invariants

- **SiteDO + R2 are the sole source of truth for content and uploaded photos.** Never re-add `src/data/*.json` or commit mutable site copy or uploaded photos into Git. Static builds fetch live content from SiteDO via `src/lib/data.ts` (`kitshn-cms/fetch`).
- **Keep client JS free of site copy.** `src/lib/cmsConfig.ts` must never import `src/lib/data.ts`; derive structural defaults with `createEmptyStore(sections, { locales: CMS_LOCALES })`.
- **Stage content changes in drafts or submissions by default.** Never write directly to live `cms` unless the user explicitly authorizes live publication. Use `cms_drafts` (`scripts/cms.mjs draft-set`) for shareable `/?draft=<slug>` previews or `cms_submissions` (`scripts/cms.mjs submit`) for owner review at `/admin/#drafts`.
- **Respect kitshn's 256 KiB row cap (stay `<= 240 KiB` per section).** `businesses` is ~167 KiB (~138.9 KiB once dead `legacyPaths`/`hasAr` are stripped, ~58+ places of headroom); store draft section payloads in immutable `dsec-*` rows referenced by `sectionKeys` (which `scripts/cms.mjs draft-set` handles automatically).
- **Keep cross-origin preview strict.** Never add `"*"` to `TRUSTED_PREVIEW_ORIGINS` in `src/lib/cmsConfig.ts`, and never write to a PR preview card's `SiteDO`.
- **Keep `/sw.js` deterministic and bypass query strings.** `src/pages/sw.js.ts` derives `VERSION` from git commit SHA + `cmsBuildMeta.manifestRevision` (never a clock) and bypasses `/_kitshn/*`, `/admin/*`, `?draft=*`, and all query-string HTML requests. It answers HTML misses with `/404.html` and never caches a not-found page under the missed path.

## Commands

```sh
npm run check          # astro sync + tsc --noEmit --runExternalCode
npm run build          # fetches live SiteDO content and builds dist/ (~201 pages)
kitshn check           # validates kitshn.recipe.ts
npm audit              # must report 0 vulnerabilities
node --check dist/sw.js
npm run cms -- export [out.json]
npm run cms -- list-drafts
npm run cms -- pull-cache        # creates ignored .cms-cache.json for CMS_OFFLINE=1
```

## Change routing

- **Content edits (text, places, events, photos):** stage in `cms_drafts` or `cms_submissions` via `scripts/cms.mjs` (or edit in `/admin/`). Do not open a Git PR just to change copy.
- **Code, layout, or schema changes:** work on a Git branch and open a Pull Request. CI deploys a PR preview (`CMS_PREVIEW=1`, placed in `Public apps` via `previews: { suggest: { room: "Public apps" } }`) rendered from live production content with rewritten upload URLs; link the PR preview URL to a draft for live Studio iframe preview.
