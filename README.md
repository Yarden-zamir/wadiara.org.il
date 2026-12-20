# wadiara.org.il

The site of מרבד ירוק — ואדי עארה (النسيج الأخضر — وادي عارة, Green Tapestry Wadi Ara): a tourism association of Jewish and Arab residents of Wadi Ara. It is a static Astro 7 site in Hebrew (`/`) and Arabic (`/ar/`), both right-to-left, running as a [kitshn](https://kitshn.yarden-zamir.com) Active Site with [kitshn-cms](https://github.com/Yarden-zamir/kitshn-cms).

## Single source of truth

Site copy, directory listings, events and uploaded photos live in kitshn `SiteDO` (`cms`, `cms_drafts`, `cms_submissions`) and R2 (`/_kitshn/uploads/<id>`), not in Git.

- Static builds fetch live content directly from `https://wadiara.yarden-zamir.com/_kitshn/data/cms` via `kitshn-cms/fetch` (`src/lib/data.ts`).
- Client JavaScript bundles contain zero site copy; `src/lib/cmsConfig.ts` derives empty structural defaults with `createEmptyStore`.
- `.github/workflows/cms-backup.yml` runs daily at 03:00 UTC (and on demand) to export live `cms` and `cms_drafts` to a 90-day Actions artifact (`cms-backup.json`).

## Editing, drafts & PR previews

- **Browser editing:** Owners sign in from the quiet „כניסת מנהל“ / „دخول الإدارة“ link at the bottom of every page or at `/admin/`. Members with `control` get inline page editing, the Content Studio (site details, editable page headings/blurbs/topics, categories, filterable places, events, photo uploads) and the inquiries inbox.
- **Versioned public drafts (`cms_drafts`):** Stage edits without changing the live site and share `/?draft=<slug>` (and `/ar/?draft=<slug>`) with anyone. Promote reviewed drafts atomically to live `cms` from the Draft Banner or Studio with conflict protection.
- **Agent submissions (`cms_submissions`):** External tools or agents propose section updates into `cms_submissions`. Owners review and apply or dismiss them in `/admin/#drafts`.
- **Cross-origin PR redesign previews:** Pull requests build with `CMS_PREVIEW=1`, rendering live production content with rewritten production upload URLs and `previewMode: true`. Standalone visits show a quiet banner linking to `https://wadiara.yarden-zamir.com/admin/`. Attaching the PR preview URL to a draft lets the production Studio drive the PR preview inside a live cross-origin `<iframe>` over `postMessage`.
- **New categories, places and events:** Items added in the Studio appear immediately at `/attractions/<category>/`, `/attractions/<category>/<slug>/` and `/events/<slug>/` (plus `/ar/` twins) through `404.html`, and receive static pages on the next build.

## CLI helper (`scripts/cms.mjs`)

Requires Node 20+ with zero extra dependencies (`draft-set` and `submit` require the [kitshn CLI](https://kitshn.com/install/)).

```sh
npm run cms -- export [out.json]        # export live cms + cms_drafts over HTTPS
npm run cms -- list-drafts              # list open drafts
npm run cms -- pull-cache               # save live cms to .cms-cache.json (gitignored)
npm run cms -- draft-set --id <slug> --title "<title>" --section <sec> --file <json> \
  [--preview-url <url>] [--pr <num>] [--branch <name>]
npm run cms -- submit --draft <slug> --section <sec> --file <json> [--note "<note>"]
```

## Develop

```sh
npm ci
npm run dev                  # fetches live SiteDO content from CMS_ORIGIN
CMS_OFFLINE=1 npm run dev    # offline dev from .cms-cache.json (run pull-cache first)
npm run build                # builds dist/ (~201 HE + AR pages) from live SiteDO
CMS_DRAFT_ID=<slug> npm run build
CMS_PREVIEW=1 npm run build  # PR preview mode (rewrites upload URLs, enables preview banner)
npm run check                # astro sync + tsc 7 over .ts and .astro files
kitshn check                 # validate kitshn.recipe.ts
kitshn try                   # run built site with a local kitshn backend
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for routes, storage and preview architecture, [kitshn.md](kitshn.md) for hosting, and [CLAUDE.md](CLAUDE.md) / [.claude/skills/wadiara-site/SKILL.md](.claude/skills/wadiara-site/SKILL.md) for agent workflows.

## License

MIT
