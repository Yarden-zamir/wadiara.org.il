/**
 * Re-renders the parts of a page that `data-cms-*` attributes cannot express, from published or previewed CMS
 * content. Each list clones the markup of its `<template data-tpl>` (rendered by the same Astro component as the
 * built items) and fills the `data-slot` elements, so an edited page keeps the built look.
 */
import { resolveRef, sanitizeUrl, type HydrateContext, type OnHydrateContext } from "kitshn-cms/hydrate";
import { initSlideshow, parseYouTubeId, youTubeThumbnailUrl, type YouTubeFacadesHandle } from "kitshn-cms/widgets";
import {
  bizAddress,
  bizHours,
  bizText,
  businessHref,
  categoryDescription,
  categoryHref,
  categoryIcon,
  categoryName,
  emailList,
  eventDate,
  eventHref,
  eventLocation,
  eventPrice,
  eventText,
  excerpt,
  inkOn,
  isSafeSlug,
  mapLinks,
  nonEmptyParagraphs,
  orgText,
  phoneLinks,
  photoAlt,
  photosFirst,
  photosOf,
  placeSearchText,
  proseBlocks,
  safeColor,
  sitePhoneHref,
  upcomingText,
  visibleBusinesses,
  visibleEvents,
  websiteHref,
  websiteLabel,
  whatsappLink,
} from "../lib/content";
import { placesCount } from "../lib/i18n";
import type { Business, Category, ImageAsset, Lang, Org, Pages, Site, Upcoming, WadiEvent } from "../lib/types";

interface Store {
  site?: Site;
  pages?: Pages;
  categories?: { items?: Category[] };
  businesses?: { items?: Business[] };
  events?: { items?: WadiEvent[] };
}

// ---------------------------------------------------------------------------------------------------------------
// Templates & post-hydrate hooks

const templates = new WeakMap<Element, HTMLTemplateElement[]>();
const hydrateHooks = new Set<() => void>();

/** Registers a callback invoked synchronously at the end of `onHydrate` (including same-page Studio previews). */
export function onAfterHydrate(fn: () => void): void {
  hydrateHooks.add(fn);
}

/** Remembers every `<template data-tpl>` by its parent before the first render replaces the parent's children. */
export function collectTemplates(root: ParentNode = document): void {
  for (const tpl of root.querySelectorAll<HTMLTemplateElement>("template[data-tpl]")) {
    const host = tpl.parentElement;
    if (!host) continue;
    const list = templates.get(host) ?? [];
    if (!list.includes(tpl)) list.push(tpl);
    templates.set(host, list);
  }
}

function clone(host: Element): HTMLElement | null {
  const tpl = templates.get(host)?.[0];
  const node = tpl?.content.firstElementChild?.cloneNode(true);
  return node instanceof HTMLElement ? node : null;
}

function replaceItems(host: Element, nodes: (Node | null)[]): void {
  host.replaceChildren(...nodes.filter((n): n is Node => n !== null), ...(templates.get(host) ?? []));
}

function slot<T extends Element = HTMLElement>(node: Element, name: string): T | null {
  const selector = `[data-slot="${name}"]`;
  return (node.matches(selector) ? node : node.querySelector(selector)) as T | null;
}

function setText(node: Element, name: string, text: string): void {
  const el = slot(node, name);
  if (el) el.textContent = text;
}

function setHidden(node: Element, name: string, hidden: boolean): void {
  const el = slot(node, name);
  if (el instanceof HTMLElement) el.hidden = hidden;
}

function setHref(el: Element | null, href: string | null | undefined, opts: { allowMailTel?: boolean } = {}): boolean {
  const safe = sanitizeUrl(href ?? "", opts);
  if (!el) return false;
  if (safe) el.setAttribute("href", safe);
  else el.removeAttribute("href");
  return Boolean(safe);
}

function setImage(img: Element | null, photo: ImageAsset | string | undefined | null, alt?: string): void {
  if (!img) return;
  const value = typeof photo === "string" ? { src: photo } : photo;
  img.setAttribute("src", sanitizeUrl(value?.src ?? "") ?? "data:,");
  img.setAttribute("alt", alt ?? value?.alt ?? "");
  for (const dim of ["width", "height"] as const) {
    const n = value?.[dim];
    if (typeof n === "number" && n > 0) img.setAttribute(dim, String(n));
    else img.removeAttribute(dim);
  }
}

function formatCount(el: HTMLElement, n: number): string {
  if (el.dataset.countNoun === "places") return placesCount(langOf(el), n);
  if (n === 1 && el.dataset.countOne) return el.dataset.countOne;
  const tpl = el.dataset.countMany ?? el.dataset.countLabel ?? "{n}";
  return tpl.replace("{n}", String(n));
}

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const langOf = (el: Element): Lang => ((el.closest("[lang]")?.getAttribute("lang") ?? "he").startsWith("ar") ? "ar" : "he");
const categoriesOf = (store: Store): Category[] => list<Category>(store.categories?.items).filter((c) => c && isSafeSlug(c.slug));

function countsByLang(store: Store): Record<Lang, Record<string, number>> {
  const counts: Record<Lang, Record<string, number>> = { he: {}, ar: {} };
  for (const lang of ["he", "ar"] as const) {
    for (const place of visibleBusinesses(list<Business>(store.businesses?.items), lang)) {
      counts[lang][place.category] = (counts[lang][place.category] ?? 0) + 1;
    }
  }
  return counts;
}

function renderEmailLinks(container: Element | null, emails: string[]): void {
  if (!container) return;
  const tpl = container.querySelector<HTMLTemplateElement>("template");
  container.replaceChildren(
    ...emails.map((addr) => {
      const node = tpl?.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
      const a = node ? slot<HTMLAnchorElement>(node, "email-link") : null;
      if (node && a) {
        a.href = `mailto:${addr}`;
        setText(node, "email-text", addr);
      }
      return node ?? document.createTextNode("");
    }),
    ...(tpl ? [tpl] : []),
  );
}

// ---------------------------------------------------------------------------------------------------------------
// Galleries

function renderSlides(el: Element, photos: ImageAsset[]): void {
  const nodes = photos.map((photo, i) => {
    const figure = clone(el);
    if (!figure) return null;
    figure.classList.toggle("is-active", i === 0);
    figure.setAttribute("aria-label", `${i + 1} / ${photos.length}`);
    const img = figure.querySelector("img");
    if (img) {
      if (i === 0) {
        img.removeAttribute("data-src");
        setImage(img, photo);
        img.setAttribute("loading", "eager");
        img.setAttribute("fetchpriority", "high");
        img.setAttribute("decoding", "sync");
      } else {
        img.removeAttribute("src");
        img.removeAttribute("fetchpriority");
        const safeSrc = sanitizeUrl(photo?.src ?? "");
        if (safeSrc) img.setAttribute("data-src", safeSrc);
        else img.removeAttribute("data-src");
        img.setAttribute("alt", photo?.alt ?? "");
        for (const dim of ["width", "height"] as const) {
          const n = photo?.[dim];
          if (typeof n === "number" && n > 0) img.setAttribute(dim, String(n));
          else img.removeAttribute(dim);
        }
        img.setAttribute("loading", "lazy");
        img.setAttribute("decoding", "async");
      }
    }
    return figure;
  });
  replaceItems(el, nodes);
  initSlideshow(el.closest("[data-slideshow]"));
}

function renderPhotos(el: HTMLElement, photos: ImageAsset[]): void {
  const context = el.dataset.context ?? "";
  const openPhoto = el.dataset.openPhoto ?? "";
  if (el.hasAttribute("data-adaptive-grid")) {
    const n = photos.length;
    el.classList.remove("grid-cols-1", "max-w-3xl", "grid-cols-2", "sm:grid-cols-3", "gallery-feature");
    if (n === 1) el.classList.add("grid-cols-1", "max-w-3xl");
    else if (n === 2) el.classList.add("grid-cols-2");
    else if (n >= 3) el.classList.add("grid-cols-2", "sm:grid-cols-3", "gallery-feature");
  }
  const feature = el.classList.contains("gallery-feature");
  const nodes = photos.map((photo, i) => {
    const item = clone(el);
    if (!item) return null;
    if (feature && i === 0) item.classList.add("col-span-2", "row-span-2");
    const link = slot(item, "link");
    const alt = photoAlt(photo, context, i);
    setHref(link, photo.src);
    link?.setAttribute("data-caption", photo.caption || alt);
    if (link && openPhoto) link.setAttribute("aria-label", `${openPhoto}: ${alt}`);
    setImage(slot(item, "img"), photo, alt);
    return item;
  });
  replaceItems(el, nodes);
  // A detail page shows a styled placeholder instead of an empty gallery.
  const wrap = el.closest("[data-photos-wrap]");
  if (wrap) {
    el.hidden = photos.length === 0;
    const empty = wrap.querySelector<HTMLElement>("[data-photos-empty]");
    if (empty) empty.hidden = photos.length > 0;
  }
}

/** `config.renderGallery`: the hero slides and the photo grids of PhotoGallery.astro. */
export function renderGallery(el: Element, items: unknown[], _ctx: HydrateContext): void | boolean {
  if (!(el instanceof HTMLElement)) return false;
  const photos = photosOf(items);
  if (el.dataset.gallery === "slides") renderSlides(el, photos);
  else if (el.dataset.gallery === "photos") renderPhotos(el, photos);
  else return false;
  return true;
}

// ---------------------------------------------------------------------------------------------------------------
// Categories

function renderCategoryCards(el: Element, value: unknown, ctx: HydrateContext): void {
  if (!(el instanceof HTMLElement)) return;
  const store = ctx.store as Store;
  const lang = (el.dataset.lang as Lang | undefined) ?? langOf(el);
  const exclude = (el.dataset.exclude ?? "").split(",").filter(Boolean);
  const counts = countsByLang(store)[lang];
  const cats = list<Category>(value).filter((c) => c && isSafeSlug(c.slug) && !exclude.includes(c.slug));
  const nodes = cats.map((cat) => {
    const item = clone(el);
    if (!item) return null;
    const color = safeColor(cat.color);
    const ink = inkOn(color);
    const icon = categoryIcon(cat);
    const count = counts[cat.slug] ?? 0;
    setHref(slot(item, "link"), categoryHref(lang, cat.slug));
    const head = slot<HTMLElement>(item, "head");
    if (head) {
      head.style.background = color;
      head.style.color = ink;
    }
    const img = slot(item, "icon");
    if (icon?.src) setImage(img, icon, "");
    else img?.remove();
    setText(item, "name", categoryName(cat, lang));
    setText(item, "description", categoryDescription(cat, lang));
    const countEl = slot<HTMLElement>(item, "count");
    if (countEl) {
      countEl.style.background = `color-mix(in srgb, ${color} 18%, white)`;
      countEl.dataset.countFor = cat.slug;
      countEl.textContent = formatCount(countEl, count);
    }
    return item;
  });
  replaceItems(el, nodes);
}

function renderCategoryChips(el: Element, value: unknown): void {
  if (!(el instanceof HTMLElement)) return;
  const lang = (el.dataset.lang as Lang | undefined) ?? langOf(el);
  const exclude = (el.dataset.exclude ?? "").split(",").filter(Boolean);
  const cats = list<Category>(value).filter((c) => c && isSafeSlug(c.slug) && !exclude.includes(c.slug));
  const nodes = cats.map((cat) => {
    const item = clone(el);
    if (!item) return null;
    setHref(slot(item, "link"), categoryHref(lang, cat.slug));
    const dot = slot<HTMLElement>(item, "dot");
    if (dot) dot.style.background = safeColor(cat.color);
    setText(item, "name", categoryName(cat, lang));
    return item;
  });
  replaceItems(el, nodes);
}

function renderDirectoryChips(el: Element, value: unknown, store: Store): void {
  if (!(el instanceof HTMLElement)) return;
  const lang = (el.dataset.lang as Lang | undefined) ?? langOf(el);
  const counts = countsByLang(store)[lang];
  const cats = list<Category>(value).filter((c) => c && isSafeSlug(c.slug) && (counts[c.slug] ?? 0) > 0);
  const existingAll = el.querySelector<HTMLButtonElement>('button[data-filter=""]');
  const allBtn = existingAll ?? el.ownerDocument.createElement("button");
  if (!existingAll) {
    allBtn.type = "button";
    allBtn.className = "chip shrink-0";
    allBtn.dataset.filter = "";
    allBtn.setAttribute("aria-pressed", "true");
    allBtn.textContent = el.dataset.allLabel ?? "";
  }
  const nodes: (Node | null)[] = [
    allBtn,
    ...cats.map((cat) => {
      const btn = clone(el);
      if (!btn) return null;
      btn.dataset.filter = cat.slug;
      const dot = slot<HTMLElement>(btn, "dot");
      if (dot) dot.style.background = safeColor(cat.color);
      setText(btn, "name", categoryName(cat, lang));
      const countEl = slot<HTMLElement>(btn, "count");
      if (countEl) {
        countEl.dataset.countFor = cat.slug;
        countEl.textContent = formatCount(countEl, counts[cat.slug] ?? 0);
      }
      return btn;
    }),
  ];
  replaceItems(el, nodes);
}

// ---------------------------------------------------------------------------------------------------------------
// Places

function applyCategoryToPlaceCard(item: HTMLElement, category: Category | undefined, lang: Lang): void {
  const color = safeColor(category?.color);
  const catName = categoryName(category, lang);
  const media = slot<HTMLElement>(item, "media") ?? item.querySelector<HTMLElement>("[style*='--cat']");
  media?.style.setProperty("--cat", color);
  const placeholder = slot<HTMLElement>(item, "placeholder");
  if (placeholder) {
    placeholder.style.setProperty("--cat", color);
    const icon = categoryIcon(category);
    const iconEl = slot<HTMLImageElement>(item, "icon");
    if (iconEl) {
      if (icon?.src) {
        setImage(iconEl, icon, "");
        iconEl.hidden = false;
      } else {
        iconEl.hidden = true;
      }
    }
  }
  const badge = slot<HTMLElement>(item, "badge");
  if (badge) {
    badge.textContent = catName;
    badge.style.background = color;
    badge.style.color = inkOn(color);
  }
}

function fillPlace(item: HTMLElement, place: Business, category: Category | undefined, lang: Lang): void {
  const { name, paragraphs } = bizText(place, lang);
  const address = bizAddress(place, lang);
  const photo = photosOf(place.photos)[0];
  item.dataset.slug = place.slug;
  item.dataset.category = place.category;
  item.dataset.search = placeSearchText(place, category, lang);
  setHref(slot(item, "link"), businessHref(lang, place.category, place.slug));
  const img = slot(item, "img");
  const placeholder = slot(item, "placeholder");
  if (photo) {
    setImage(img, photo, photoAlt(photo, name));
    placeholder?.remove();
  } else {
    img?.remove();
  }
  applyCategoryToPlaceCard(item, category, lang);
  setText(item, "name", name);
  setText(item, "address", address);
  setHidden(item, "address-row", !address);
  setText(item, "excerpt", excerpt(paragraphs, 150));
}

function renderPlaces(el: Element, value: unknown, ctx: HydrateContext): void {
  if (!(el instanceof HTMLElement)) return;
  const store = ctx.store as Store;
  const lang = (el.dataset.lang as Lang | undefined) ?? langOf(el);
  const cats = categoriesOf(store);
  let places = visibleBusinesses(list<Business>(value), lang);
  if (el.dataset.category) places = places.filter((p) => p.category === el.dataset.category);
  if (el.hasAttribute("data-featured")) places = places.filter((p) => p.featured);
  if (el.dataset.exclude) places = places.filter((p) => p.slug !== el.dataset.exclude);
  if (el.dataset.order === "photos-first") places = photosFirst(places);
  const limit = Number(el.dataset.limit);
  if (limit > 0) places = places.slice(0, limit);
  const nodes = places.map((place) => {
    const item = clone(el);
    if (item) {
      fillPlace(
        item,
        place,
        cats.find((c) => c.slug === place.category),
        lang,
      );
    }
    return item;
  });
  replaceItems(el, nodes);
  const section = el.closest<HTMLElement>("[data-hide-empty]");
  if (section) section.hidden = places.length === 0;
}

function syncBizCategoryUI(el: Element, category: Category | undefined, categorySlug: string, lang: Lang): void {
  const color = safeColor(category?.color);
  const chip = slot<HTMLAnchorElement>(el, "category");
  if (chip) {
    chip.textContent = categoryName(category, lang);
    chip.style.background = color;
    chip.style.color = inkOn(color);
    setHref(chip, categoryHref(lang, categorySlug));
  }
  const wrap = el.ownerDocument.querySelector<HTMLElement>("[data-photos-empty]");
  if (wrap) {
    wrap.style.setProperty("--cat", color);
    const icon = categoryIcon(category);
    const img = wrap.querySelector<HTMLImageElement>("img");
    if (img) {
      if (icon?.src) {
        setImage(img, icon, "");
        img.hidden = false;
      } else {
        img.hidden = true;
      }
    }
  }
}

/** The contact panel of a place's page. */
function renderBizInfo(el: Element, value: unknown, ctx: HydrateContext): void {
  const place = value as Business | undefined;
  if (!place || typeof place !== "object") return;
  const lang = langOf(el);
  const category = categoriesOf(ctx.store as Store).find((c) => c.slug === place.category);
  syncBizCategoryUI(el, category, place.category, lang);

  const address = bizAddress(place, lang);
  setText(el, "address", address);
  setHidden(el, "address-row", !address);

  const hours = bizHours(place, lang);
  setText(el, "hours", hours);
  setHidden(el, "hours-row", !hours);

  const phones = slot<HTMLElement>(el, "phones");
  if (phones) {
    const rawPhone = (place.phone ?? "").trim();
    const links = phoneLinks(rawPhone);
    const hasPhone = rawPhone.length > 0;
    const showRawPhone = hasPhone && links.map((p) => p.display).join(", ") !== rawPhone;
    const tpl = phones.querySelector<HTMLTemplateElement>("template");
    phones.replaceChildren(
      ...links.map((phone) => {
        const node = tpl?.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
        const a = node ? slot<HTMLAnchorElement>(node, "phone-link") : null;
        if (node && a) {
          a.href = phone.href;
          setText(node, "phone-text", phone.display);
        }
        return node ?? document.createTextNode("");
      }),
      ...(tpl ? [tpl] : []),
    );
    phones.hidden = links.length === 0;
    setHidden(el, "phone-row", !hasPhone);
    const rawEl = slot<HTMLElement>(el, "phone-raw");
    if (rawEl) {
      rawEl.textContent = rawPhone;
      rawEl.hidden = !showRawPhone;
      rawEl.classList.toggle("mt-1.5", links.length > 0);
      rawEl.classList.toggle("text-[0.86rem]", links.length > 0);
      rawEl.classList.toggle("text-muted", links.length > 0);
      rawEl.classList.toggle("text-[0.98rem]", links.length === 0);
      rawEl.classList.toggle("text-ink", links.length === 0);
    }
  }

  const waHref = whatsappLink(place.whatsapp ?? "");
  setHref(slot(el, "whatsapp"), waHref);
  setHidden(el, "whatsapp-row", !waHref);

  const emails = emailList(place.email);
  renderEmailLinks(slot(el, "emails"), emails);
  setHidden(el, "email-row", emails.length === 0);

  const web = websiteHref(place.website);
  const site = slot<HTMLAnchorElement>(el, "website");
  if (site && web) {
    setHref(site, web);
    setText(el, "website-text", websiteLabel(web));
  }
  setHidden(el, "website-row", !web);

  const fbHref = websiteHref(place.facebook);
  setHref(slot(el, "facebook"), fbHref);
  setHidden(el, "facebook-row", !fbHref);

  const igHref = websiteHref(place.instagram);
  setHref(slot(el, "instagram"), igHref);
  setHidden(el, "instagram-row", !igHref);

  // mapLinks() returns null for missing, zero or legacy placeholder coordinates (isPlaceholderCoords), so the row and
  // both navigation links disappear until real coordinates are entered.
  const maps = mapLinks(place.lat, place.lng);
  setHidden(el, "maps-row", !maps);
  setHref(slot(el, "google"), maps?.google);
  setHref(slot(el, "waze"), maps?.waze);
}

// ---------------------------------------------------------------------------------------------------------------
// Events, upcoming, organizations, prose, subjects

function renderEventMeta(el: Element, value: unknown, ctx: HydrateContext): void {
  const event = value as WadiEvent | undefined;
  if (!event || typeof event !== "object") return;
  const lang = langOf(el);
  const { title } = eventText(event, lang);
  const date = eventDate(event, lang);
  const location = eventLocation(event, lang);
  const price = eventPrice(event, lang);
  const regHref = websiteHref(event.registrationUrl);

  setText(el, "date", date);
  setHidden(el, "date-row", !date);
  setText(el, "location", location);
  setHidden(el, "location-row", !location);
  setText(el, "price", price);
  setHidden(el, "price-row", !price);
  setHidden(el, "event-meta", !(date || location || price));

  const regLink = slot<HTMLAnchorElement>(el, "registration-link");
  if (regLink) {
    setHref(regLink, regHref);
    regLink.hidden = !regHref;
  }

  const wa = slot<HTMLAnchorElement>(el, "event-wa");
  if (wa) {
    const prefix = wa.dataset.waPrefix ?? "";
    const waText = `${prefix} ${title}`.trim();
    wa.dataset.waText = waText;
    const whatsappNumber = (ctx.store as Store).site?.contact?.whatsappNumber ?? "";
    if (whatsappNumber) wa.href = whatsappLink(whatsappNumber, waText);
  }
}

function renderEvents(el: Element, value: unknown): void {
  if (!(el instanceof HTMLElement)) return;
  const lang = langOf(el);
  let items = visibleEvents(list<WadiEvent>(value), lang);
  const kinds = (el.dataset.kinds ?? "").split(",").filter(Boolean);
  if (kinds.length) items = items.filter((e) => kinds.includes(e.kind));
  if (el.dataset.exclude) items = items.filter((e) => e.slug !== el.dataset.exclude);
  const limit = Number(el.dataset.limit);
  if (limit > 0) items = items.slice(0, limit);
  const kindLabels = JSON.parse(el.dataset.kindLabels ?? "{}") as Record<string, string>;
  const nodes = items.map((event) => {
    const item = clone(el);
    if (!item) return null;
    const { title, paragraphs } = eventText(event, lang);
    const photo = photosOf(event.photos)[0];
    setHref(slot(item, "link"), eventHref(lang, event.slug));
    const img = slot(item, "img");
    if (photo) {
      setImage(img, photo, photoAlt(photo, title));
      slot(item, "placeholder")?.remove();
    } else {
      img?.remove();
      const isRamadan = event.kind === "ramadan";
      setHidden(item, "icon-moon", !isRamadan);
      setHidden(item, "icon-calendar", isRamadan);
    }
    setText(item, "badge", kindLabels[event.kind] ?? "");
    setText(item, "title", title);
    setText(item, "excerpt", excerpt(paragraphs, 130));
    return item;
  });
  replaceItems(el, nodes);
  const section = el.closest<HTMLElement>("[data-hide-empty]");
  if (section) section.hidden = items.length === 0;
}

function renderUpcoming(el: Element, value: unknown): void {
  const lang = langOf(el);
  const nodes = list<Upcoming>(value).map((entry) => {
    const item = clone(el);
    if (!item) return null;
    const own = upcomingText(entry, lang);
    setText(item, "title", own.title);
    setText(item, "text", own.text);
    const link = slot<HTMLAnchorElement>(item, "link");
    const href = entry?.href?.startsWith("/") && lang === "ar" && !entry.href.startsWith("/ar/") ? `/ar${entry.href}` : entry?.href;
    const ok = setHref(link, href);
    if (link) {
      link.hidden = !ok;
      if (ok && /^https?:/i.test(href ?? "")) {
        link.target = "_blank";
        link.rel = "noopener";
      } else {
        link.removeAttribute("target");
        link.removeAttribute("rel");
      }
    }
    return item;
  });
  replaceItems(el, nodes);
}

function renderOrgs(el: Element, value: unknown): void {
  const lang = langOf(el);
  const nodes = list<Org>(value).map((org) => {
    const item = clone(el);
    if (!item) return null;
    const own = orgText(org, lang);
    setImage(slot(item, "logo"), org.logo, own.name);
    setHidden(item, "logo-wrap", !org.logo?.src);
    setText(item, "name", own.name);
    setText(item, "location-text", own.location);
    setHidden(item, "location", !own.location);
    const text = slot(item, "text");
    if (text) {
      text.replaceChildren(
        ...own.paragraphs.map((p) => {
          const para = document.createElement("p");
          para.textContent = p;
          return para;
        }),
      );
    }
    const rawPhone = (org.phone ?? "").trim();
    const phone = phoneLinks(rawPhone)[0];
    const hasPhone = rawPhone.length > 0;
    setHidden(item, "phone-row", !hasPhone);
    setHidden(item, "phone", !phone);
    setHidden(item, "phone-raw", Boolean(phone) || !hasPhone);
    if (phone) {
      setHref(slot(item, "phone"), phone.href, { allowMailTel: true });
      setText(item, "phone-text", phone.display);
    } else if (hasPhone) {
      setText(item, "phone-raw-text", rawPhone);
    }
    const emails = emailList(org.email);
    renderEmailLinks(slot(item, "emails"), emails);
    setHidden(item, "email-row", emails.length === 0);
    const web = websiteHref(org.website);
    setHidden(item, "website-row", !web);
    if (web) {
      setHref(slot(item, "website"), web);
      setText(item, "website-text", websiteLabel(web));
    }
    setHidden(item, "contacts", !hasPhone && emails.length === 0 && !web);
    return item;
  });
  replaceItems(el, nodes);
}

function renderProse(el: Element, value: unknown, ctx: HydrateContext): void {
  const doc = el.ownerDocument;
  let paragraphs = nonEmptyParagraphs(value as string[] | undefined);
  if (!paragraphs.length && el instanceof HTMLElement && el.dataset.cmsFallback) {
    paragraphs = nonEmptyParagraphs(resolveRef(ctx.store, el.dataset.cmsFallback) as string[] | undefined);
  }
  const nodes = proseBlocks(paragraphs).map((block) => {
    if (block.kind === "facts") {
      const dl = doc.createElement("dl");
      dl.className = "facts";
      for (const fact of block.items) {
        const row = doc.createElement("div");
        const dt = doc.createElement("dt");
        const dd = doc.createElement("dd");
        dt.textContent = fact.label;
        dd.textContent = fact.value;
        row.append(dt, dd);
        dl.append(row);
      }
      return dl;
    }
    const node = doc.createElement(block.kind === "heading" ? "h3" : "p");
    node.textContent = block.text;
    return node;
  });
  el.replaceChildren(...nodes);
}

function renderSubjects(el: Element, value: unknown): void {
  if (!(el instanceof HTMLSelectElement)) return;
  let items = list<unknown>(value)
    .map((v) => String(v ?? "").trim())
    .filter(Boolean);
  if (!items.length && el.dataset.defaultSubjects) {
    try {
      items = (JSON.parse(el.dataset.defaultSubjects) as string[]).filter(Boolean);
    } catch {
      items = [];
    }
  }
  if (!items.length) return;
  const current = el.value;
  el.replaceChildren(
    ...items.map((subject) => {
      const opt = el.ownerDocument.createElement("option");
      opt.value = subject;
      opt.textContent = subject;
      return opt;
    }),
  );
  if (items.includes(current)) el.value = current;
}

export const renderers: Record<string, (el: Element, value: unknown, ctx: HydrateContext) => void> = {
  places: renderPlaces,
  bizInfo: renderBizInfo,
  eventMeta: renderEventMeta,
  events: (el, value) => renderEvents(el, value),
  upcoming: (el, value) => renderUpcoming(el, value),
  orgs: (el, value) => renderOrgs(el, value),
  prose: renderProse,
  categoryCards: renderCategoryCards,
  categoryChips: (el, value) => renderCategoryChips(el, value),
  directoryChips: (el, value, ctx) => renderDirectoryChips(el, value, ctx.store as Store),
  subjects: (el, value) => renderSubjects(el, value),
};

// ---------------------------------------------------------------------------------------------------------------
// Values that many elements repeat

let youtube: YouTubeFacadesHandle | null = null;
export function setYouTubeFacades(handle: YouTubeFacadesHandle): void {
  youtube = handle;
}

/** `config.onHydrate`: fallbacks, category counts & colors, brand patterns, contact links, video, forms and directory. */
export function onHydrate(raw: Record<string, unknown>, ctx: OnHydrateContext): void {
  const store = raw as Store;
  const root = ctx.root;
  const doc = root instanceof Document ? root : document;

  // 1. Arabic-to-Hebrew & i18n default fallbacks on `data-cms-text` + live `hidden` toggling for leads.
  for (const el of root.querySelectorAll<HTMLElement>("[data-cms-text]")) {
    const ref = el.dataset.cmsText;
    if (!ref) continue;
    const needsCheck =
      Boolean(el.dataset.cmsFallback) || el.dataset.cmsDefault !== undefined || el.hasAttribute("data-hide-if-empty");
    if (!needsCheck) continue;
    const rawVal = resolveRef(raw, ref);
    const fbVal = el.dataset.cmsFallback ? resolveRef(raw, el.dataset.cmsFallback) : undefined;
    if (rawVal === undefined && fbVal === undefined) continue;
    let resolved = typeof rawVal === "string" || typeof rawVal === "number" ? String(rawVal).trim() : "";
    if (!resolved && (typeof fbVal === "string" || typeof fbVal === "number")) {
      resolved = String(fbVal).trim();
    }
    if (!resolved && el.dataset.cmsDefault !== undefined) {
      resolved = el.dataset.cmsDefault;
    }
    if (el.textContent !== resolved) el.textContent = resolved;
    if (el.hasAttribute("data-hide-if-empty")) el.hidden = resolved.length === 0;
  }

  // 2. Arabic-to-Hebrew fallback on `data-cms-paragraphs` blocks (`about`, `ramadan`, `accessibility`).
  for (const el of root.querySelectorAll<HTMLElement>("[data-cms-paragraphs][data-cms-fallback]")) {
    const primary = nonEmptyParagraphs(resolveRef(raw, el.dataset.cmsParagraphs ?? "") as string[] | undefined);
    if (primary.length > 0) continue;
    const fallback = nonEmptyParagraphs(resolveRef(raw, el.dataset.cmsFallback ?? "") as string[] | undefined);
    if (!fallback.length) continue;
    el.replaceChildren(
      ...fallback.map((text) => {
        const p = doc.createElement("p");
        p.textContent = text;
        return p;
      }),
    );
  }

  // 3. Category counts (with singular grammar) & cross-section category UI sync.
  const counts = countsByLang(store);
  const cats = categoriesOf(store);
  const catBySlug = new Map(cats.map((c) => [c.slug, c]));

  if (cats.length > 0) {
    // Re-sync Directory filter chips whenever either `businesses` or `categories` hydrates.
    for (const host of root.querySelectorAll<HTMLElement>('[data-cms-renderer="directoryChips"]')) {
      renderDirectoryChips(host, cats, store);
    }
    // CategoryView tinted header (color, ink, icon).
    for (const header of root.querySelectorAll<HTMLElement>("[data-category-header]")) {
      const cat = catBySlug.get(header.dataset.categoryHeader ?? "");
      if (!cat) continue;
      const color = safeColor(cat.color);
      header.style.background = color;
      header.style.color = inkOn(color);
      const iconImg = header.querySelector<HTMLImageElement>("[data-category-icon]");
      if (iconImg) {
        const icon = categoryIcon(cat);
        if (icon?.src) {
          setImage(iconImg, icon, "");
          iconImg.hidden = false;
        } else {
          iconImg.hidden = true;
        }
      }
    }
    // Refresh PlaceGrid category pills/colors even when `only: ["categories"]`.
    for (const card of root.querySelectorAll<HTMLElement>("[data-place][data-category]")) {
      const cat = catBySlug.get(card.dataset.category ?? "");
      if (cat) applyCategoryToPlaceCard(card, cat, langOf(card));
    }
    // Refresh BizInfo category pill + empty-photo placeholder even when `only: ["categories"]`.
    for (const aside of root.querySelectorAll<HTMLElement>('[data-cms-renderer="bizInfo"]')) {
      const ref = aside.getAttribute("data-cms-list");
      const place = ref ? (resolveRef(raw, ref) as Business | undefined) : undefined;
      const slug = place?.category;
      if (slug) syncBizCategoryUI(aside, catBySlug.get(slug), slug, langOf(aside));
    }
    // Keep PlaceBody category breadcrumb synced (built pages & 404 new-item pages).
    for (const crumb of root.querySelectorAll<HTMLAnchorElement>("[data-place-category-crumb]")) {
      const slug = crumb.dataset.placeCategoryCrumb ?? "";
      const cat = catBySlug.get(slug);
      if (cat) {
        const lang = langOf(crumb);
        crumb.textContent = categoryName(cat, lang);
        setHref(crumb, categoryHref(lang, slug));
      }
    }
  }

  for (const el of root.querySelectorAll<HTMLElement>("[data-count-for]")) {
    const lang = langOf(el);
    const n = counts[lang][el.dataset.countFor ?? ""] ?? 0;
    el.textContent = formatCount(el, n);
  }

  // Keep EventBody parent breadcrumb synced with `event.kind`.
  for (const crumb of root.querySelectorAll<HTMLAnchorElement>("[data-event-parent-crumb]")) {
    const ref = crumb.dataset.eventRef;
    if (!ref) continue;
    const event = resolveRef(raw, ref) as WadiEvent | undefined;
    if (!event || typeof event !== "object") continue;
    const isRamadan = event.kind === "ramadan";
    const href = isRamadan ? crumb.dataset.ramadanHref : crumb.dataset.eventsHref;
    const label = isRamadan ? crumb.dataset.ramadanLabel : crumb.dataset.eventsLabel;
    if (href) setHref(crumb, href);
    if (label) crumb.textContent = label;
  }

  // 4. Brand patterns.
  const brand = store.site?.brand;
  const header = sanitizeUrl(brand?.headerPattern?.src ?? "");
  const footer = sanitizeUrl(brand?.footerPattern?.src ?? "");
  if (header) doc.documentElement.style.setProperty("--header-pattern", `url(${JSON.stringify(header)})`);
  if (footer) doc.documentElement.style.setProperty("--footer-pattern", `url(${JSON.stringify(footer)})`);

  // 5. Contact links (auto-deriving `tel:` from `contact.phone`) and contact forms.
  const contact = store.site?.contact;
  if (contact) {
    const tel = sanitizeUrl(sitePhoneHref(contact), { allowMailTel: true });
    if (tel) for (const a of root.querySelectorAll<HTMLAnchorElement>("a[data-contact-phone]")) a.href = tel;
    if (contact.email) for (const a of root.querySelectorAll<HTMLAnchorElement>("a[data-contact-email]")) a.href = `mailto:${contact.email}`;
    if (contact.whatsappNumber) {
      for (const a of root.querySelectorAll<HTMLAnchorElement>("a[data-wa-text]")) {
        const wa = whatsappLink(contact.whatsappNumber, a.dataset.waText);
        if (wa) a.href = wa;
      }
    }
    for (const form of root.querySelectorAll<HTMLFormElement>("[data-inquiry-form]")) {
      if (contact.whatsappNumber) form.dataset.whatsapp = contact.whatsappNumber;
      if (contact.email) form.dataset.email = contact.email;
      if (contact.phone) form.dataset.phone = contact.phone;
    }
  }

  // 6. YouTube video facades.
  const video = store.site?.youtubeVideo;
  const id = parseYouTubeId(video?.id ?? "");
  if (video && id) {
    for (const facade of root.querySelectorAll<HTMLElement>("[data-youtube]")) {
      const lang = langOf(facade);
      const title = (lang === "ar" ? video.titleAr?.trim() || video.titleHe?.trim() : video.titleHe?.trim()) || "";
      if (facade.dataset.ytId === id && facade.dataset.ytTitle === title) continue;
      facade.dataset.ytId = id;
      facade.dataset.ytTitle = title;
      facade.setAttribute("href", `https://www.youtube.com/watch?v=${id}`);
      facade.querySelector("img")?.setAttribute("src", youTubeThumbnailUrl(id));
      const label = facade.querySelector("[data-yt-label]");
      if (label) label.textContent = title;
    }
    youtube?.refresh();
  }

  // 7. Map thumbnail opens its own photo in the lightbox with live caption.
  const map = sanitizeUrl((store.site?.mapImage as ImageAsset | undefined)?.src ?? "");
  const home = store.pages?.home;
  for (const a of root.querySelectorAll<HTMLAnchorElement>("a[data-map-zoom]")) {
    if (map) a.href = map;
    if (home) {
      const lang = langOf(a);
      const mapTitle = (lang === "ar" ? home.mapTitleAr : home.mapTitleHe)?.trim();
      if (mapTitle) a.dataset.caption = mapTitle;
    }
  }

  // 8. Notify directory filters and contact forms (covers same-page Studio previews too).
  for (const hook of hydrateHooks) hook();
}
