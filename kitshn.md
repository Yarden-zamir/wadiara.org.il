# kitshn

This repository deploys with [kitshn](https://kitshn.yarden-zamir.com).

- `kitshn.recipe.ts` declares one Active `site` app: kitshn builds the Astro site into `dist/` and publishes it on `place-edge`. No server or machine runs.
- Collection `cms` holds published edits (an atomic manifest plus immutable section rows); only `control` writes it. `uploads` stores photos.
- Collection `inquiries` stores contact form rows (`create: view`, rate-limited); only `control` reads or updates them, in the inbox or from the kitshn map.
- `spa.fallback` serves `404.html` for missed addresses, which also renders places and events added in the CMS.
- `public/_redirects` maps the legacy WordPress Hebrew and Arabic URLs to the new routes with 301s.
- `.github/workflows/kitshn.yml` calls `Yarden-zamir/kitshn/.github/workflows/kitshn-deploy.yml@main` with GitHub OIDC, so the repo needs no deploy secrets.
- `kitshn-env.d.ts` is written by `kitshn types`; rerun it after a kitshn upgrade.
