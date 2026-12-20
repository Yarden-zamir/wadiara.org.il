---
name: wadiara-site
description: Operate, update content, manage drafts/submissions, upload media and develop code/redesign PRs on wadiara.org.il (bilingual HE/AR Astro 7 + kitshn-cms Active Site).
---

# wadiara.org.il Operations & Development

Use this skill for content updates, drafts, submissions, local development and code/layout PRs on `wadiara.org.il`.
If `kitshn` CLI is not installed yet, follow the [kitshn install instructions](https://kitshn.com/install/) before running `kitshn` or write commands in `scripts/cms.mjs`. For CMS internals, see the [kitshn-cms docs](https://github.com/Yarden-zamir/kitshn-cms).

## Facts & Identifiers

- **Live origin:** `https://wadiara.yarden-zamir.com` (and `https://wadiara.org.il` once DNS moves)
- **kitshn card ID:** `app-wadiara-org-il-1502521768-prod`
- **Collections in `kitshn.recipe.ts`:**
  - `cms` — live authoritative content (`manifest` + immutable `sec-*` rows). Read: `view`; write: `control`.
  - `cms_drafts` — versioned public drafts (`draft-<slug>` + immutable `dsec-*` rows). Read: `view`; write: `control`.
  - `cms_submissions` — agent draft proposals reviewed at `/admin/#drafts`. Read/write: `control`.
  - `inquiries` — contact form inbox. Create: `view` (rate-limited); read/update/delete: `control`.
- **Authoritative sections (`src/lib/cmsConfig.ts`):** `site`, `pages`, `categories`, `businesses` (~167 KiB raw, ~138.9 KiB once dead `legacyPaths`/`hasAr` are stripped; keep `<= 240 KiB`), `events`.
- **Languages:** Hebrew at `/` (default, RTL) and Arabic at `/ar/` (RTL). Keep `he` and `ar` fields aligned; Arabic text falls back to Hebrew when empty, and `arOnly: true` items appear only under `/ar/`.

## 1. Decide whether a request is content or code

1. **Content-only request** (updating copy, hours, phone numbers, places, events, galleries, photos):
   - Do NOT edit or recreate `src/data/*.json` and do NOT open a Git PR.
   - Stage changes into `cms_drafts` (preferred when you hold `control` and want a shareable `/?draft=<slug>` link) or `cms_submissions` (when you want explicit owner review/merge into a draft).
   - Never mutate live `cms` directly unless the user explicitly authorizes publishing live.
2. **Code, styling, component, route, or schema change:**
   - Work on a Git branch and open a Pull Request.
   - Pull Requests automatically build with `GITHUB_EVENT_NAME=pull_request` (`CMS_PREVIEW=1`, `PUBLIC_CMS_PREVIEW=1`), fetching live production content, rewriting `/_kitshn/uploads/...` to `https://wadiara.yarden-zamir.com/_kitshn/uploads/...`, placing previews in `Public apps` (`previews: { suggest: { room: "Public apps" } }`), and enabling `previewMode`.

## 2. Read current content & develop offline

Export live `cms` + open `cms_drafts` over public HTTPS (no `kitshn` CLI or `npm ci` required):

```sh
node scripts/cms.mjs export cms-snapshot.json
node scripts/cms.mjs list-drafts
```

Build or run `astro dev` locally:

```sh
npm run dev                                  # fetches live SiteDO content from CMS_ORIGIN
npm run cms -- pull-cache                    # writes gitignored .cms-cache.json
CMS_OFFLINE=1 npm run dev                    # offline dev from .cms-cache.json
CMS_FIXTURE_FILE=path/to/export.json npm run build
CMS_DRAFT_ID=spring-tours npm run build      # static build overlaid with a draft
```

Remove temporary exported JSON files (and `.cms-cache.json` if not needed) before committing.

## 3. Fast agent content fill (`scripts/cms.mjs` & `kitshn op site.rows_mutate`)

Always start from the current live section so existing fields are preserved:

1. Export live content: `node scripts/cms.mjs export /tmp/wadiara-live.json`.
2. Write the updated section JSON (one of `site`, `pages`, `categories`, `businesses`, `events`) to a temporary file, keeping UTF-8 size `<= 240 KiB` (especially for `businesses`).
3. Stage into a draft or submission:

**Option A — Versioned public draft (`cms_drafts`, requires `control`):**

```sh
node scripts/cms.mjs draft-set \
  --id spring-tours \
  --title "Spring Tours 2026" \
  --section events \
  --file /tmp/events-next.json
```

`draft-set` writes an immutable `dsec-<slug>-<sec>-<stamp>` row first, then creates or conditionally patches (`ifVersion`) `draft-<slug>` via `kitshn op site.rows_mutate --input -` (piped on stdin), and retires superseded `dsec-*` rows. Share `https://wadiara.yarden-zamir.com/?draft=spring-tours` (and `/ar/?draft=spring-tours`) for review; the owner publishes from `/admin/` (or the Draft Banner).

**Option B — Agent draft submission (`cms_submissions`):**

```sh
node scripts/cms.mjs submit \
  --draft spring-tours \
  --section pages \
  --file /tmp/pages-patch.json \
  --note "Updated Ramadan nights intro in HE and AR"
```

Uses `kitshn op site.rows_mutate` via the `kitshn` CLI. Tell the owner to open `https://wadiara.yarden-zamir.com/admin/#drafts` and click **Apply to Draft**.

**Direct `kitshn op site.rows_mutate` rules (if bypassing `scripts/cms.mjs`):**
- Always pass JSON on stdin (`kitshn op site.rows_mutate --input -`), never inline credentials or huge JSON on argv.
- Always pass `cardId: "app-wadiara-org-il-1502521768-prod"` and `ifVersion: "<revision>"` when patching `draft-<slug>`.
- Store uploaded photo paths as relative `"/_kitshn/uploads/<id>"` (never hardcode a hostname inside CMS JSON).

## 4. Browser editor, drafts & PR preview `<iframe>` bridge

- Production owners sign in via the footer link (`כניסת מנהל` / `دخول الإدارة`) or `/admin/`.
- Live `cms` is `authoritative: true` (no destructive "Reset to default"; JSON backup/import and **Clean unused uploads** live in Settings).
- To test a redesign PR live with draft edits before merging:
  1. Push your branch and open a PR so CI deploys `https://pr-<num>-wadiara.yarden-zamir.com/`.
  2. Link the preview URL to a draft:
     ```sh
     node scripts/cms.mjs draft-set \
       --id spring-redesign \
       --title "Spring Redesign" \
       --preview-url https://pr-<num>-wadiara.yarden-zamir.com/ \
       --pr <num> \
       --branch redesign/spring
     ```
  3. Open `https://wadiara.yarden-zamir.com/admin/`, switch to the draft, and open **Live Preview**. Production Studio streams `kcms:preview-apply` over `postMessage` to the exact preview origin; the preview page (`connectPreviewReceiver`) validates `event.origin` against `TRUSTED_PREVIEW_ORIGINS` and `event.source === window.parent`, rewrites `/_kitshn/uploads/...` to the production origin, and updates the DOM live.
  4. Visiting the PR preview standalone shows a quiet banner linking to `https://wadiara.yarden-zamir.com/admin/` and never touches `SiteDO`.

## 5. Verification before reporting done

For code changes:
- Run `npm run check`, `npm run build` (confirm ~201 HE + AR pages build cleanly from live SiteDO), `kitshn check`, `npm audit` (0 vulnerabilities), and `node --check dist/sw.js`.
- Verify built HTML stays intact without a backend (empty `createEmptyStore` defaults must not overwrite static DOM) and cross-origin `postMessage` preview updates DOM with 0 console/page errors.

For content changes:
- Confirm live `cms` is unchanged unless live publication was explicitly authorized.
- Verify the staged draft renders at `https://wadiara.yarden-zamir.com/?draft=<slug>` and `/ar/?draft=<slug>`, or that the submission is listed in `/admin/#drafts`.
- Confirm any newly added `/_kitshn/uploads/<id>` photo returns HTTP 200.
