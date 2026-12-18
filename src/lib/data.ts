import siteJson from "../data/site.json";
import pagesJson from "../data/pages.json";
import categoriesJson from "../data/categories.json";
import businessesJson from "../data/businesses.json";
import eventsJson from "../data/events.json";
import { visibleBusinesses, visibleEvents } from "./content";
import type { Business, Category, Lang, Pages, Site, WadiEvent } from "./types";

export * from "./content";

/** The built-in content. Published CMS edits patch the pages in the browser (see src/lib/cmsConfig.ts). */
export const site: Site = siteJson;
export const pages: Pages = pagesJson as Pages;
export const categories: Category[] = categoriesJson.items;
export const businesses: Business[] = businessesJson.items;
export const events: WadiEvent[] = eventsJson.items as WadiEvent[];

/** The eight attraction categories with an original icon of their own; "other" is listed in the directory only. */
export const mainCategories = categories.filter((c) => c.slug !== "other");

export function requireCategory(slug: string): Category {
  const found = categories.find((c) => c.slug === slug);
  if (!found) throw new Error(`Unknown category: ${slug}`);
  return found;
}

export const categoryOf = (slug: string): Category | undefined => categories.find((c) => c.slug === slug);

export const businessesFor = (lang: Lang): Business[] => visibleBusinesses(businesses, lang);
export const eventsFor = (lang: Lang): WadiEvent[] => visibleEvents(events, lang);

export function countsFor(lang: Lang): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const b of businessesFor(lang)) counts[b.category] = (counts[b.category] ?? 0) + 1;
  return counts;
}

export const brandName = (lang: Lang): string => (lang === "he" ? site.brand.nameHe : site.brand.nameAr);
export const tagline = (lang: Lang): string => (lang === "he" ? site.brand.taglineHe : site.brand.taglineAr);
