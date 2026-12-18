# Architecture — wadiara.org.il (מרבד ירוק — ואדי עארה)

Static bilingual RTL (Hebrew default at `/`, Arabic at `/ar/`) Astro 7 site deployed as a kitshn Active Site, powered by the shared `kitshn-cms` core and editor (`Yarden-zamir/kitshn-cms`).

## Visual Identity (Restored & Modernized)
The original WordPress child theme broke after a parent theme update (stacked slides, duplicated menu bullets, blank category strip, broken map embed, broken `/ar/` homepage). This rebuild restores the authentic Green Tapestry (מרבד ירוק / النسيج الأخضر) brand and elevates it cleanly for modern desktop and mobile:
- **Palette:** Primary olive green `#678044`, deep olive arabesque header `#4E6530`, warm buttercup slogan bar `#F4EEA9`, warm sage-stone surface `#EFF2E8` / `#E2E5D8`, charcoal-olive ink `#33382E`, dark arabesque footer `#3F423B`, plus each of the 8 attraction categories' original badge colors.
- **Original brand graphics preserved locally:** Circular trilingual crest logo (`greentLOGOweb1`), olive arabesque top pattern (`top_strip_bg`), dark charcoal arabesque footer pattern (`footer_bg`), Wadi Ara illustrated map (`map2`), all 6 panoramic `2000×487` hero banners, and all 8 original category icons (`morim`, `mifgashim`, `sadnaot`, `atarim`, `tipulim`, `matamim`, `lina`, `moreshet`).
- **Typography:** `Alef` + `Heebo` for Hebrew, `Cairo` / `Noto Sans Arabic` for Arabic.

## Routes
- **Hebrew (default, RTL):**
  - `/` — Home (full-width panoramic hero slideshow + buttercup slogan bar + upcoming events card, 8 attraction category cards with icons & counts + live search, featured Wadi Ara places grid, YouTube video facade + Wadi Ara map + working contact form)
  - `/attractions/` — Full searchable/filterable directory of all Wadi Ara businesses & sites
  - `/attractions/<category>/` — Category listing page with colored icon header and business cards
  - `/attractions/<category>/<slug>/` — Business detail page (photo gallery with lightbox, description, address, phone, email, website, Google Maps / Waze pin from lat/lng, related places)
  - `/events/` & `/events/<slug>/` — Tours & regional events (including Ramadan Nights & festival pages)
  - `/ramadan/` — Ramadan Nights feature page
  - `/gallery/` — Regional photo gallery with lightbox
  - `/about/` — About the association
  - `/partners/` & `/municipalities/` — Partner organizations & regional municipalities with logos and contacts
  - `/contact/` — Contact page with kitshn Active Site `inquiries` form
  - `/accessibility/` — Accessibility statement
- **Arabic (`/ar/`, RTL):** Matching Arabic home (fixing the broken `/ar/` redirect), full directory, categories, business detail pages, events, Ramadan, gallery, about, partners, municipalities, and contact.
- **Owner Studio:** `/admin/` (`noindex`) mounts `kitshn-cms` Content Studio + Inquiries inbox.
- **Legacy redirects:** `public/_redirects` maps legacy Hebrew/Arabic WordPress URLs to the clean routes with `301`.

## Stack, CMS & Performance
- Astro `^7.5.2`, Vite 8, Tailwind CSS `^4.3.5`, TypeScript `^7.1.2` + `@astrojs/ts-content-mapper`, `kitshn-cms` pinned to `#2a94615c18395c50349f0c83138d8b6cb9b299f0` (`css-what` override `^8.1.0` for 0 `npm audit` issues).
- `kitshn-cms` collection backend (`storage: { kind: "collection", collection: "cms" }`), SWR session cache, automatic browser HEIC→WebP upload conversion, in-place Sign Out returning to site, discreet footer login button (`כניסת מנהל` / `دخول الإدارة`).
- Navigation performance: Astro `prefetch`, Chrome Speculation Rules prerender on public pages, deterministic build-versioned `/sw.js` precaching Service Worker strictly bypassing `/_kitshn/*` and `/admin/*`, and LCP hero image preload.
