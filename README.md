# wadiara.org.il

The site of מרבד ירוק — ואדי עארה (النسيج الأخضر — وادي عارة, Green Tapestry Wadi Ara): a tourism association of Jewish and Arab residents of Wadi Ara. A static Astro 7 site in Hebrew (`/`) and Arabic (`/ar/`), both right-to-left, that runs as a [kitshn](https://kitshn.yarden-zamir.com) Active Site and edits itself through [kitshn-cms](https://github.com/Yarden-zamir/kitshn-cms).

## Editing the site

Owners sign in from the quiet „כניסת מנהל“ / „دخول الإدارة“ link at the bottom of every page. A Member with `control` then gets the owner toolbar: inline page editing, the Content Studio (site details, pages, categories, every place and event in Hebrew and Arabic, photo uploads) and the inquiries inbox with email and WhatsApp replies. `/admin/` opens the Studio as a full page.

A place or event added in the Studio appears at once at its address (`/attractions/<category>/<slug>/`, `/events/<slug>/` and the `/ar/` twins), and gets a static page on the next build.

## Develop

```sh
npm ci
npm run dev       # http://localhost:4321, without kitshn: no editing, the form falls back to WhatsApp and email
npm run build     # dist/
npm run check     # astro sync + tsc 7 over .ts and .astro files
kitshn check      # the recipe
kitshn try        # the built site with a local kitshn backend (KITSHN_TRY_AS=owner or anonymous)
```

See [ARCHITECTURE.md](ARCHITECTURE.md) for routes, design and the editing model, and [kitshn.md](kitshn.md) for hosting.

## License

MIT
