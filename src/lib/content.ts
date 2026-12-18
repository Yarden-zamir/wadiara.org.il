/**
 * Pure helpers shared by the Astro pages (build time) and the CMS renderers (browser). Nothing here imports the data
 * files, so edited content in the browser follows the same rules as the built-in content at build time.
 */
import { localePath } from "./i18n";
import type { Business, Category, ImageAsset, Lang, WadiEvent } from "./types";

export const categoryHref = (lang: Lang, slug: string): string => localePath(`/attractions/${slug}/`, lang);
export const businessHref = (lang: Lang, category: string, slug: string): string =>
  localePath(`/attractions/${category}/${slug}/`, lang);
export const eventHref = (lang: Lang, slug: string): string => localePath(`/events/${slug}/`, lang);

/** The Hebrew site lists only places it had pages for; the Arabic site lists them all. */
export function visibleBusinesses(list: readonly Business[], lang: Lang): Business[] {
  return list.filter((b) => b && b.slug && (lang === "ar" || !b.arOnly));
}

export function visibleEvents(list: readonly WadiEvent[], lang: Lang): WadiEvent[] {
  return list.filter((e) => e && e.slug && (lang === "ar" || !e.arOnly));
}

/** The text of a place in `lang`, falling back to Hebrew where the Arabic is empty. */
export function bizText(b: Business, lang: Lang): { name: string; paragraphs: string[] } {
  const own = b[lang];
  return {
    name: own?.name?.trim() || b.he?.name || "",
    paragraphs: own?.paragraphs?.length ? own.paragraphs : (b.he?.paragraphs ?? []),
  };
}

export function bizAddress(b: Business, lang: Lang): string {
  return (b.address?.[lang] || b.address?.he || "").trim();
}

export function eventText(e: WadiEvent, lang: Lang): { title: string; paragraphs: string[] } {
  const own = e[lang];
  return {
    title: own?.title?.trim() || e.he?.title || "",
    paragraphs: own?.paragraphs?.length ? own.paragraphs : (e.he?.paragraphs ?? []),
  };
}

export const categoryName = (c: Category | undefined, lang: Lang): string => c?.[lang]?.name || c?.he?.name || "";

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

export function mapLinks(lat: unknown, lng: unknown): MapLinks | null {
  const la = typeof lat === "number" ? lat : Number(lat);
  const ln = typeof lng === "number" ? lng : Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || (la === 0 && ln === 0)) return null;
  const pos = `${la.toFixed(6)},${ln.toFixed(6)}`;
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${pos}`,
    waze: `https://waze.com/ul?ll=${pos}&navigate=yes`,
  };
}

export function whatsappLink(number: string, text?: string): string {
  const digits = (number ?? "").replace(/\D/g, "");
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

/** Lowercased text a directory search matches against. */
export function searchText(...parts: (string | undefined)[]): string {
  return parts
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/[\u0591-\u05C7\u064B-\u065F"'׳״`’]/g, "")
    .replace(/\s+/g, " ");
}

export const photosOf = (value: unknown): ImageAsset[] =>
  (Array.isArray(value) ? value : []).filter((p): p is ImageAsset => Boolean(p) && typeof p.src === "string" && p.src.length > 0);

/** The alt text of a photo: its own, else the place or page it belongs to. */
export function photoAlt(photo: ImageAsset | undefined, context: string, index?: number): string {
  const own = photo?.alt?.trim();
  if (own && !/^(img|dsc|image)[-_\d]/i.test(own)) return own;
  return index === undefined ? context : `${context} — ${index + 1}`;
}
