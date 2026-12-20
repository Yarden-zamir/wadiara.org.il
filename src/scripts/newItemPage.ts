/**
 * The static build has a page per category, place and event published in SiteDO at build time. One the owner adds
 * in the Content Studio later exists only in live SiteDO content, so its address serves the 404 page
 * (`spa.fallback`); this turns that page into the new item's page from the hidden templates in 404.astro.
 */
import type { CmsStore } from "kitshn-cms/hydrate";
import {
  bizText,
  businessHref,
  categoryHref,
  categoryName,
  eventHref,
  eventText,
  isSafeSlug,
  whatsappLink,
} from "../lib/content";
import type { Business, Category, Lang, Site, WadiEvent } from "../lib/types";

const FALLBACK_BRAND: Record<Lang, string> = { he: "מרבד ירוק — ואדי עארה", ar: "النسيج الأخضر — وادي عارة" };

type Match =
  | { lang: Lang; kind: "category"; slug: string }
  | { lang: Lang; kind: "place"; category: string; slug: string }
  | { lang: Lang; kind: "event"; slug: string };

function match(pathname: string): Match | null {
  let path: string;
  try {
    path = decodeURI(pathname);
  } catch {
    return null;
  }
  const place = /^\/(?:(ar)\/)?attractions\/([^/]+)\/([^/]+)\/?$/.exec(path);
  if (place && isSafeSlug(place[2]) && isSafeSlug(place[3])) {
    return { lang: place[1] ? "ar" : "he", kind: "place", category: place[2]!, slug: place[3]! };
  }
  const category = /^\/(?:(ar)\/)?attractions\/([^/]+)\/?$/.exec(path);
  if (category && isSafeSlug(category[2])) {
    return { lang: category[1] ? "ar" : "he", kind: "category", slug: category[2]! };
  }
  const event = /^\/(?:(ar)\/)?events\/([^/]+)\/?$/.exec(path);
  if (event && isSafeSlug(event[2])) return { lang: event[1] ? "ar" : "he", kind: "event", slug: event[2]! };
  return null;
}

function fill(template: HTMLTemplateElement, replacements: Record<string, string>): DocumentFragment {
  const page = template.content.cloneNode(true) as DocumentFragment;
  const patch = (root: ParentNode) => {
    for (const el of root.querySelectorAll("*")) {
      for (const name of el.getAttributeNames()) {
        let value = el.getAttribute(name) ?? "";
        let changed = false;
        for (const [token, next] of Object.entries(replacements)) {
          if (value.includes(token)) {
            value = value.replaceAll(token, next);
            changed = true;
          }
        }
        if (changed) el.setAttribute(name, value);
      }
      // Nested templates (a related-places or category-places grid) carry tokens too.
      if (el instanceof HTMLTemplateElement) patch(el.content);
    }
  };
  patch(page);
  return page;
}

function patchLanguageSwitchers(twins: { he: string; ar: string }): void {
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-lang-switch="he"]')) a.href = twins.he;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('a[data-lang-switch="ar"]')) a.href = twins.ar;
}

export const mountNewItemPage = {
  /** Reads the address once, before the CMS loads. */
  prepare() {
    const notFound = document.querySelector<HTMLElement>("[data-not-found]");
    const target = notFound ? match(location.pathname) : null;
    let mounted = false;
    return {
      /** True on 404.astro when the URL matches a category, place or event route that may exist in live SiteDO. */
      active: Boolean(target),
      /** Mounts the category, place or event page the address names. Returns true when it did. */
      mount(store: CmsStore): boolean {
        if (mounted || !notFound || !target) return false;
        const items = (
          target.kind === "category"
            ? store.categories?.items
            : target.kind === "place"
              ? store.businesses?.items
              : store.events?.items
        ) as (Category | Business | WadiEvent)[] | undefined;
        const item = Array.isArray(items) ? items.find((candidate) => candidate?.slug === target.slug) : undefined;
        if (!item) return false;
        if (target.kind !== "category" && target.lang === "he" && (item as Business | WadiEvent).arOnly) return false;
        if (target.kind === "place" && (item as Business).category !== target.category) return false;
        const template = document.querySelector<HTMLTemplateElement>(`template[data-new-page="${target.kind}"][data-lang="${target.lang}"]`);
        if (!template) return false;

        const sectionId = target.kind === "category" ? "categories" : target.kind === "place" ? "businesses" : "events";
        const ref = `${sectionId}:items[slug=${target.slug}]`;
        const page = fill(template, {
          "@REF@": ref,
          "@SLUG@": target.slug,
          "@CAT@": target.kind === "place" ? (item as Business).category : "",
        });

        const title =
          target.kind === "category"
            ? categoryName(item as Category, target.lang) || target.slug
            : target.kind === "place"
              ? bizText(item as Business, target.lang).name
              : eventText(item as WadiEvent, target.lang).title;

        // Set PhotoGallery context before `runtime.apply` runs `renderPhotos`.
        const gallery = page.querySelector<HTMLElement>('[data-gallery="photos"]');
        if (gallery) gallery.dataset.context = title;

        // Populate page-specific metadata and HE<->AR twin links.
        if (target.kind === "category") {
          const category = item as Category;
          patchLanguageSwitchers({
            he: categoryHref("he", category.slug),
            ar: categoryHref("ar", category.slug),
          });
        } else if (target.kind === "place") {
          const place = item as Business;
          const cats = Array.isArray(store.categories?.items) ? (store.categories.items as Category[]) : [];
          const cat = cats.find((c) => c?.slug === place.category);
          const crumb = page.querySelector<HTMLAnchorElement>("[data-place-category-crumb]");
          if (crumb) {
            crumb.href = categoryHref(target.lang, place.category);
            crumb.textContent = categoryName(cat, target.lang) || place.category;
          }
          patchLanguageSwitchers({
            he: place.arOnly ? categoryHref("he", place.category) : businessHref("he", place.category, place.slug),
            ar: businessHref("ar", place.category, place.slug),
          });
        } else {
          const event = item as WadiEvent;
          const crumb = page.querySelector<HTMLAnchorElement>("[data-event-parent-crumb]");
          if (crumb) {
            const isRamadan = event.kind === "ramadan";
            const href = isRamadan ? crumb.dataset.ramadanHref : crumb.dataset.eventsHref;
            const label = isRamadan ? crumb.dataset.ramadanLabel : crumb.dataset.eventsLabel;
            if (href) crumb.href = href;
            if (label) crumb.textContent = label;
          }
          const wa = page.querySelector<HTMLAnchorElement>('[data-slot="event-wa"]');
          if (wa) {
            const waText = `${wa.dataset.waPrefix ?? ""} ${title}`.trim();
            wa.dataset.waText = waText;
            const waNum = (store.site as Site | undefined)?.contact?.whatsappNumber ?? "";
            if (waNum) wa.href = whatsappLink(waNum, waText);
          }
          patchLanguageSwitchers({
            he: event.arOnly ? "/events/" : eventHref("he", event.slug),
            ar: eventHref("ar", event.slug),
          });
        }

        notFound.replaceWith(page);
        mounted = true;
        document.documentElement.lang = target.lang;
        const siteBrand = (store.site as Site | undefined)?.brand;
        const brand =
          (target.lang === "ar"
            ? siteBrand?.nameAr?.trim() || siteBrand?.nameHe?.trim()
            : siteBrand?.nameHe?.trim()) || FALLBACK_BRAND[target.lang];
        document.title = `${title} | ${brand}`;
        document.querySelector('meta[name="robots"]')?.remove();
        return true;
      },
    };
  },
};
