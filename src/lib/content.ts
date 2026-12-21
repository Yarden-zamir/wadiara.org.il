/**
 * Pure helpers shared by the Astro pages (build time) and the CMS renderers (browser). Nothing here imports the data
 * files, so edited content in the browser follows the same rules as the built-in content at build time.
 */
import { localePath } from "./i18n";
import type { Business, Category, ImageAsset, Lang, MaybeLocalized, Org, TitledText, Upcoming, WadiEvent } from "./types";

/** Safe URL path segment for places, categories and events (matches `newItemPage.ts`). */
export const SAFE_SLUG = /^[\p{L}\p{N}_-]+$/u;
/** Canonical ASCII slug format recommended for new items. */
export const ASCII_SLUG = /^[a-z0-9][a-z0-9-]*$/;
/** Matches kitshn PR preview hostnames such as `pr-42-wadiara.*` or `wadiara-pr-42.*`. */
export const PREVIEW_HOST_RE = /(?:^|-)pr-\d+(?:-|\.)/;

export const isSafeSlug = (value: unknown): value is string => typeof value === "string" && SAFE_SLUG.test(value);

export const categoryHref = (lang: Lang, slug: string): string => localePath(`/attractions/${slug}/`, lang);
export const businessHref = (lang: Lang, category: string, slug: string): string =>
  localePath(`/attractions/${category}/${slug}/`, lang);
export const eventHref = (lang: Lang, slug: string): string => localePath(`/events/${slug}/`, lang);

/** Non-empty trimmed text, falling back to `fallback`. */
export const pickText = (primary: string | undefined | null, fallback: string): string => primary?.trim() || fallback;

/** Filters out empty/whitespace paragraphs. */
export function nonEmptyParagraphs(value: readonly string[] | undefined | null): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((p) => String(p ?? "")).filter((p) => p.trim().length > 0);
}

/** The Hebrew site lists only places it had pages for; the Arabic site lists them all. */
export function visibleBusinesses(list: readonly Business[], lang: Lang): Business[] {
  return list.filter((b) => b && isSafeSlug(b.slug) && (lang === "ar" || !b.arOnly));
}

export function visibleEvents(list: readonly WadiEvent[], lang: Lang): WadiEvent[] {
  return list.filter((e) => e && isSafeSlug(e.slug) && (lang === "ar" || !e.arOnly));
}

/** Resolves a `{ he, ar }` field (with sibling-locale fallback) or a legacy plain string. */
export function localizedText(value: MaybeLocalized | undefined | null, lang: Lang): string {
  if (typeof value === "string") return value.trim();
  if (!value || typeof value !== "object") return "";
  const other: Lang = lang === "he" ? "ar" : "he";
  return value[lang]?.trim() || value[other]?.trim() || "";
}

/** The text of a place in `lang`, falling back field-by-field to the other locale where empty. */
export function bizText(b: Business, lang: Lang): { name: string; paragraphs: string[] } {
  const other: Lang = lang === "he" ? "ar" : "he";
  const own = b?.[lang];
  const fallback = b?.[other];
  const ownParas = nonEmptyParagraphs(own?.paragraphs);
  return {
    name: own?.name?.trim() || fallback?.name?.trim() || "",
    paragraphs: ownParas.length ? ownParas : nonEmptyParagraphs(fallback?.paragraphs),
  };
}

export function bizAddress(b: Business, lang: Lang): string {
  return localizedText(b?.address, lang);
}

export function bizHours(b: Business, lang: Lang): string {
  return localizedText(b?.hours, lang);
}

/** The text of an event in `lang`, falling back field-by-field to the other locale where empty. */
export function eventText(e: WadiEvent, lang: Lang): { title: string; paragraphs: string[] } {
  const other: Lang = lang === "he" ? "ar" : "he";
  const own = e?.[lang];
  const fallback = e?.[other];
  const ownParas = nonEmptyParagraphs(own?.paragraphs);
  return {
    title: own?.title?.trim() || fallback?.title?.trim() || "",
    paragraphs: ownParas.length ? ownParas : nonEmptyParagraphs(fallback?.paragraphs),
  };
}

export function eventDate(e: WadiEvent, lang: Lang): string {
  return localizedText(e?.date, lang);
}

export function eventPrice(e: WadiEvent, lang: Lang): string {
  return localizedText(e?.price, lang);
}

export function eventLocation(e: WadiEvent, lang: Lang): string {
  return localizedText(e?.location, lang);
}

/** Organization text in `lang`, falling back field-by-field to the other locale where empty. */
export function orgText(org: Org, lang: Lang): { name: string; location: string; paragraphs: string[] } {
  const other: Lang = lang === "he" ? "ar" : "he";
  const own = org?.[lang];
  const fallback = org?.[other];
  const ownParas = nonEmptyParagraphs(own?.paragraphs);
  return {
    name: own?.name?.trim() || fallback?.name?.trim() || "",
    location: own?.location?.trim() || fallback?.location?.trim() || "",
    paragraphs: ownParas.length ? ownParas : nonEmptyParagraphs(fallback?.paragraphs),
  };
}

/** Upcoming item text in `lang`, falling back field-by-field to the other locale where empty. */
export function upcomingText(entry: Upcoming, lang: Lang): { title: string; text: string } {
  const other: Lang = lang === "he" ? "ar" : "he";
  const own = entry?.[lang];
  const fallback = entry?.[other];
  return {
    title: own?.title?.trim() || fallback?.title?.trim() || "",
    text: own?.text?.trim() || fallback?.text?.trim() || "",
  };
}

/** Titled page copy (`about`, `ramadan`, `accessibility`) with field-by-field sibling fallback. */
export function titledText(page: { he?: TitledText; ar?: TitledText } | undefined, lang: Lang): TitledText {
  const other: Lang = lang === "he" ? "ar" : "he";
  const own = page?.[lang];
  const fallback = page?.[other];
  const ownParas = nonEmptyParagraphs(own?.paragraphs);
  return {
    title: own?.title?.trim() || fallback?.title?.trim() || "",
    paragraphs: ownParas.length ? ownParas : nonEmptyParagraphs(fallback?.paragraphs),
  };
}

/** Events overview title + intro with field-by-field sibling fallback. */
export function eventsPageText(
  page: { he?: { title?: string; intro?: string }; ar?: { title?: string; intro?: string } } | undefined,
  lang: Lang,
): { title: string; intro: string } {
  const other: Lang = lang === "he" ? "ar" : "he";
  const own = page?.[lang];
  const fallback = page?.[other];
  return {
    title: own?.title?.trim() || fallback?.title?.trim() || "",
    intro: own?.intro?.trim() || fallback?.intro?.trim() || "",
  };
}

export const categoryName = (c: Category | undefined, lang: Lang): string => {
  const other: Lang = lang === "he" ? "ar" : "he";
  return c?.[lang]?.name?.trim() || c?.[other]?.name?.trim() || "";
};
export const categoryDescription = (c: Category | undefined, lang: Lang): string => {
  const other: Lang = lang === "he" ? "ar" : "he";
  return c?.[lang]?.description?.trim() || c?.[other]?.description?.trim() || "";
};

/** Resolves a category's icon, skipping empty `{ src: "" }` values left when `bigIcon` is cleared in the Studio. */
export function categoryIcon(c: Category | undefined): ImageAsset | null {
  if (c?.bigIcon?.src) return c.bigIcon;
  if (c?.icon?.src) return c.icon;
  return null;
}

const DARK_INK = "#2E3329";

function luminance(hex: string): number | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1]!, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** White or dark ink, whichever contrasts more with a category color (dark ink on the heritage gold #f4d037). */
export function inkOn(hex: string): string {
  const l = luminance(hex ?? "");
  if (l === null) return "#ffffff";
  const white = 1.05 / (l + 0.05);
  const dark = (l + 0.05) / ((luminance(DARK_INK) ?? 0.03) + 0.05);
  return dark > white ? DARK_INK : "#ffffff";
}

/** A category color, or the brand olive when the value is not a plain #RRGGBB. */
export const safeColor = (hex: string | undefined): string => (/^#[0-9a-f]{6}$/i.test(hex ?? "") ? hex! : "#678044");

/** The first sentences of a text, at most `max` characters. */
export function excerpt(paragraphs: readonly string[], max = 140): string {
  const text = paragraphs
    .filter((p) => !isFact(p))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).trim()}…`;
}

export interface PhoneLink {
  display: string;
  href: string;
}

/** Callable numbers in a free-text phone field such as "איריס 054-7500981, רמי 052-3631029, פקס - 04-6379317". */
export function phoneLinks(raw: string | undefined): PhoneLink[] {
  const out: PhoneLink[] = [];
  for (const part of (raw ?? "").split(/[,|]/)) {
    if (/פקס|فاكس|fax/i.test(part)) continue;
    const re = /(?:\+?972[-\s]?)?0?(5\d|[2-489]|7\d)[-\s]?(\d{3})[-\s]?(\d{4})|1[-\s]?[78]00[-\s]?\d{2,3}[-\s]?\d{3,4}/g;
    for (const m of part.matchAll(re)) {
      const digits = m[0].replace(/\D/g, "");
      if (digits.startsWith("1")) {
        out.push({ display: m[0].trim(), href: `tel:${digits}` });
        continue;
      }
      const local = digits.replace(/^972/, "").replace(/^0/, "");
      if (local.length < 8 || local.length > 9) continue;
      out.push({ display: m[0].trim(), href: `tel:+972${local}` });
    }
  }
  return out.filter((p, i) => out.findIndex((q) => q.href === p.href) === i);
}

/** Derives a `tel:` href from `contact.phone` (so editing `phone` stays in sync), falling back to `phoneHref`. */
export function sitePhoneHref(contact: { phone?: string; phoneHref?: string } | undefined): string {
  const fromPhone = phoneLinks(contact?.phone)[0]?.href;
  if (fromPhone) return fromPhone;
  const cleaned = (contact?.phone ?? "").trim().replace(/[^\d+]/g, "");
  if (/\d/.test(cleaned)) return `tel:${cleaned}`;
  const raw = (contact?.phoneHref ?? "").trim();
  return /^tel:[+\d]+$/i.test(raw) ? raw : "";
}

export function emailList(raw: string | undefined): string[] {
  return (raw ?? "").split(/[\s,;]+/).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
}

/** A website value as a safe absolute link, or "". */
export function websiteHref(raw: string | undefined): string {
  const w = (raw ?? "").trim();
  if (!w) return "";
  const url = /^https?:\/\//i.test(w) ? w : `https://${w}`;
  return /^https?:\/\/[^/?#@\s]+\.[^/?#@\s]+/i.test(url) ? url : "";
}

export function websiteLabel(href: string): string {
  return href.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
}

export interface MapLinks {
  google: string;
  waze: string;
}

/**
 * Synthetic coordinates the legacy WordPress import assigned to places without a real location. Dozens of unrelated
 * places share each pair, so navigating to it sends visitors to the wrong place.
 */
export const PLACEHOLDER_COORDS: readonly (readonly [lat: number, lng: number])[] = [
  [32.484427, 35.010069],
  [32.517127, 35.148529],
];
const PLACEHOLDER_TOLERANCE = 1e-5;

/** True when `lat`/`lng` match one of the legacy import placeholders (within 1e-5°, about a metre). */
export function isPlaceholderCoords(lat: number, lng: number): boolean {
  return PLACEHOLDER_COORDS.some(
    ([pLat, pLng]) => Math.abs(lat - pLat) <= PLACEHOLDER_TOLERANCE && Math.abs(lng - pLng) <= PLACEHOLDER_TOLERANCE,
  );
}

/**
 * Google Maps and Waze links for a place, or null when the coordinates are missing, 0,0 or a legacy placeholder
 * (see `isPlaceholderCoords`). Used by the built page (`BizInfo.astro`) and the CMS renderer (`cmsRender.ts`).
 */
export function mapLinks(lat: unknown, lng: unknown): MapLinks | null {
  if (lat === null || lat === undefined || lat === "" || lng === null || lng === undefined || lng === "") return null;
  const la = typeof lat === "number" ? lat : Number(lat);
  const ln = typeof lng === "number" ? lng : Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || (la === 0 && ln === 0)) return null;
  if (isPlaceholderCoords(la, ln)) return null;
  const pos = `${la.toFixed(6)},${ln.toFixed(6)}`;
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${pos}`,
    waze: `https://waze.com/ul?ll=${pos}&navigate=yes`,
  };
}

/** Normalizes Israeli local (050-…) and international (972…) numbers to digits for wa.me links. */
export function normalizeWhatsappDigits(raw: string | undefined): string {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0") && digits.length >= 9 && digits.length <= 10) return `972${digits.slice(1)}`;
  return digits;
}

export function whatsappLink(number: string, text?: string): string {
  const digits = normalizeWhatsappDigits(number);
  if (!digits) return "";
  const base = `https://wa.me/${digits}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

const FACT = /^([^:\d]{2,22}):\s*(.+)$/;

/** True for a "label: value" detail line such as "עלות: 50 ש״ח". */
export function isFact(paragraph: string): boolean {
  return FACT.test(paragraph.trim());
}

export type ProseBlock = { kind: "text"; text: string } | { kind: "heading"; text: string } | { kind: "facts"; items: { label: string; value: string }[] };

/** Splits paragraphs into text, short headings ("בהנחיית:") and runs of "label: value" facts. */
export function proseBlocks(paragraphs: readonly string[]): ProseBlock[] {
  const blocks: ProseBlock[] = [];
  for (const raw of paragraphs) {
    const text = String(raw ?? "").trim();
    if (!text) continue;
    const fact = FACT.exec(text);
    if (fact) {
      const last = blocks.at(-1);
      const item = { label: fact[1]!.trim(), value: fact[2]!.trim() };
      if (last?.kind === "facts") last.items.push(item);
      else blocks.push({ kind: "facts", items: [item] });
    } else if (text.length < 40 && text.endsWith(":")) blocks.push({ kind: "heading", text: text.slice(0, -1) });
    else blocks.push({ kind: "text", text });
  }
  return blocks;
}

/** Lowercased, diacritic- and Arabic-normalized text a directory search matches against. */
export function searchText(...parts: (string | undefined)[]): string {
  return parts
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/[\u0591-\u05C7\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640"'׳״`’]/g, "")
    .replace(/[إأآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

/** Full searchable text of a place card across Hebrew and Arabic names, addresses, phones and all paragraphs. */
export function placeSearchText(place: Business, category: Category | undefined, lang: Lang): string {
  const { name, paragraphs } = bizText(place, lang);
  const address = bizAddress(place, lang);
  const catName = categoryName(category, lang);
  const rawPhone = place.phone ?? "";
  const phoneDigits = rawPhone.replace(/\D+/g, "");
  const perPhoneDigits = phoneLinks(rawPhone).map((p) => p.display.replace(/\D+/g, ""));
  const waDigits = (place.whatsapp ?? "").replace(/\D+/g, "");
  return searchText(
    name,
    place.he?.name,
    place.ar?.name,
    address,
    place.address?.he,
    place.address?.ar,
    catName,
    category?.he?.name,
    category?.ar?.name,
    rawPhone,
    phoneDigits,
    ...perPhoneDigits,
    place.whatsapp,
    waDigits,
    ...paragraphs,
  );
}

export const photosOf = (value: unknown): ImageAsset[] =>
  (Array.isArray(value) ? value : []).filter((p): p is ImageAsset => Boolean(p) && typeof p.src === "string" && p.src.length > 0);

/** Places with at least one photo first, each group keeping its CMS order (the directory's default order). */
export function photosFirst<T extends Pick<Business, "photos">>(places: readonly T[]): T[] {
  const withPhotos = places.filter((p) => photosOf(p.photos).length > 0);
  return [...withPhotos, ...places.filter((p) => photosOf(p.photos).length === 0)];
}

/** The alt text of a photo: its own, else the place or page it belongs to. */
export function photoAlt(photo: ImageAsset | undefined, context: string, index?: number): string {
  const own = photo?.alt?.trim();
  if (own && !/^(img|dsc|image)[-_\d]/i.test(own)) return own;
  return index === undefined ? context : `${context} — ${index + 1}`;
}
