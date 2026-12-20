# kitshn

This repository deploys with [kitshn](https://kitshn.yarden-zamir.com).

- `kitshn.recipe.ts` declares one Active `site` app: kitshn builds the Astro site into `dist/` (fetching live content from SiteDO) and publishes it on `place-edge`. No server or machine runs.
- Collection `cms` holds authoritative live content (atomic `manifest` + immutable `sec-*` rows); only `control` writes it. `uploads` stores photos in R2.
- Collection `cms_drafts` holds versioned public drafts (`draft-<slug>` + immutable `dsec-*` rows); anyone may read (`/?draft=<slug>`), only `control` writes.
- Collection `cms_submissions` holds agent draft proposals reviewed at `/admin/#drafts`; only `control` reads or writes.
- Collection `inquiries` stores contact form rows (`create: view`, rate-limited); only `control` reads or updates them, in the inbox or from the kitshn map.
- `spa.fallback` serves `404.html` for missed addresses, which also renders places and events added in the CMS before the next build.
- `public/_redirects` maps the legacy WordPress Hebrew and Arabic URLs to the new routes with 301s.
- `.github/workflows/kitshn.yml` calls `Yarden-zamir/kitshn/.github/workflows/kitshn-deploy.yml@main` with `npm-cache: true` and GitHub OIDC, so the repo needs no deploy secrets.
- `.github/workflows/cms-backup.yml` exports live `cms` + `cms_drafts` daily into a 90-day Actions artifact (`cms-backup.json`).
- `kitshn-env.d.ts` is written by `kitshn types`; rerun it after a kitshn upgrade.
