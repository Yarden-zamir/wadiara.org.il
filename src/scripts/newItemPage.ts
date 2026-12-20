/**
 * The static build has a page per place and event published in SiteDO at build time. One the owner adds in the
 * Content Studio later exists only in live SiteDO content, so its address serves the 404 page (`spa.fallback`);
 * this turns that page into the new item's page from the hidden templates in 404.astro.
 */
import type { CmsStore } from "kitshn-cms/hydrate";
import { bizText, eventText } from "../lib/content";
import type { Business, Lang, WadiEvent } from "../lib/types";

const BRAND: Record<Lang, string> = { he: "מרבד ירוק — ואדי עארה", ar: "النسيج الأخضر — وادي عارة" };
const SAFE = /^[\p{L}\p{N}_-]+$/u;

type Match = { lang: Lang; kind: "place"; category: string; slug: string } | { lang: Lang; kind: "event"; slug: string };

function match(pathname: string): Match | null {
  let path: string;
  try {
    path = decodeURI(pathname);
  } catch {
    return null;
  }
  const place = /^\/(?:(ar)\/)?attractions\/([^/]+)\/([^/]+)\/?$/.exec(path);
  if (place && SAFE.test(place[2]!) && SAFE.test(place[3]!)) {
    return { lang: place[1] ? "ar" : "he", kind: "place", category: place[2]!, slug: place[3]! };
  }
  const event = /^\/(?:(ar)\/)?events\/([^/]+)\/?$/.exec(path);
  if (event && SAFE.test(event[2]!)) return { lang: event[1] ? "ar" : "he", kind: "event", slug: event[2]! };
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
      // Nested templates (a related-places grid) carry tokens too.
      if (el instanceof HTMLTemplateElement) patch(el.content);
    }
  };
  patch(page);
  return page;
}

export const mountNewItemPage = {
  /** Reads the address once, before the CMS loads. */
  prepare() {
    const notFound = document.querySelector<HTMLElement>("[data-not-found]");
    const target = notFound ? match(location.pathname) : null;
    let mounted = false;
    return {
      /** Mounts the place or event page the address names. Returns true when it did. */
      mount(store: CmsStore): boolean {
        if (mounted || !notFound || !target) return false;
        const items = (target.kind === "place" ? store.businesses?.items : store.events?.items) as (Business | WadiEvent)[] | undefined;
        const item = Array.isArray(items) ? items.find((candidate) => candidate?.slug === target.slug) : undefined;
        if (!item) return false;
        if (target.lang === "he" && item.arOnly) return false;
        if (target.kind === "place" && (item as Business).category !== target.category) return false;
        const template = document.querySelector<HTMLTemplateElement>(`template[data-new-page="${target.kind}"][data-lang="${target.lang}"]`);
        if (!template) return false;

        const ref = `${target.kind === "place" ? "businesses" : "events"}:items[slug=${target.slug}]`;
        const page = fill(template, {
          "@REF@": ref,
          "@SLUG@": target.slug,
          "@CAT@": target.kind === "place" ? (item as Business).category : "",
        });
        notFound.replaceWith(page);
        mounted = true;
        document.documentElement.lang = target.lang;
        const title = target.kind === "place" ? bizText(item as Business, target.lang).name : eventText(item as WadiEvent, target.lang).title;
        document.title = `${title} | ${BRAND[target.lang]}`;
        document.querySelector('meta[name="robots"]')?.remove();
        return true;
      },
    };
  },
};
