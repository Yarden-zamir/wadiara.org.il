/**
 * Re-renders the parts of a page that `data-cms-*` attributes cannot express, from published or previewed CMS
 * content. Each list clones the markup of its `<template data-tpl>` (rendered by the same Astro component as the
 * built items) and fills the `data-slot` elements, so an edited page keeps the built look.
 */
import { resolveRef, sanitizeUrl, type HydrateContext, type OnHydrateContext } from "kitshn-cms/hydrate";
import { initSlideshow, parseYouTubeId, youTubeThumbnailUrl, type YouTubeFacadesHandle } from "kitshn-cms/widgets";
import {
  bizAddress,
  bizText,
  businessHref,
  categoryHref,
  categoryName,
  emailList,
  eventHref,
  eventText,
  excerpt,
  inkOn,
  mapLinks,
  phoneLinks,
  photoAlt,
  photosOf,
  proseBlocks,
  safeColor,
  searchText,
  visibleBusinesses,
  visibleEvents,
  websiteHref,
  websiteLabel,
  whatsappLink,
} from "../lib/content";
import type { Business, Category, ImageAsset, Lang, Org, Site, Upcoming, WadiEvent } from "../lib/types";

interface Store {
  site?: Site;
  categories?: { items?: Category[] };
  businesses?: { items?: Business[] };
  events?: { items?: WadiEvent[] };
}

// ---------------------------------------------------------------------------------------------------------------
// Templates

const templates = new WeakMap<Element, HTMLTemplateElement[]>();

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

const list = <T>(value: unknown): T[] => (Array.isArray(value) ? (value as T[]) : []);
const langOf = (el: Element): Lang => ((el.closest("[lang]")?.getAttribute("lang") ?? "he").startsWith("ar") ? "ar" : "he");
const categoriesOf = (store: Store): Category[] => list<Category>(store.categories?.items);

// ---------------------------------------------------------------------------------------------------------------
// Galleries

function renderSlides(el: Element, photos: ImageAsset[]): void {
  const nodes = photos.map((photo, i) => {
    const figure = clone(el);
    if (!figure) return null;
    figure.classList.toggle("is-active", i === 0);
    const img = figure.querySelector("img");
    setImage(img, photo);
    if (img && i === 0) {
      img.setAttribute("loading", "eager");
      img.setAttribute("fetchpriority", "high");
    }
    return figure;
  });
  replaceItems(el, nodes);
  initSlideshow(el.closest("[data-slideshow]"));
}

function renderPhotos(el: HTMLElement, photos: ImageAsset[]): void {
  const context = el.dataset.context ?? "";
  const feature = el.classList.contains("gallery-feature");
  const nodes = photos.map((photo, i) => {
    const item = clone(el);
    if (!item) return null;
    if (feature && i === 0) item.classList.add("col-span-2", "row-span-2");
    const link = slot(item, "link");
    const alt = photoAlt(photo, context, i);
    setHref(link, photo.src);
    link?.setAttribute("data-caption", photo.caption || alt);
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
// Places

function fillPlace(item: HTMLElement, place: Business, category: Category | undefined, lang: Lang): void {
  const { name, paragraphs } = bizText(place, lang);
  const address = bizAddress(place, lang);
  const color = safeColor(category?.color);
  const catName = categoryName(category, lang);
  const photo = photosOf(place.photos)[0];
  item.dataset.slug = place.slug;
  item.dataset.category = place.category;
  item.dataset.search = searchText(name, place.he?.name, place.ar?.name, address, place.address?.he, catName, ...paragraphs.slice(0, 2));
  setHref(slot(item, "link"), businessHref(lang, place.category, place.slug));
  const img = slot(item, "img");
  const placeholder = slot(item, "placeholder");
  if (photo) {
    setImage(img, photo, photoAlt(photo, name));
    placeholder?.remove();
  } else {
    img?.remove();
    placeholder?.style.setProperty("--cat", color);
    const icon = category?.bigIcon ?? category?.icon;
    if (icon?.src) setImage(slot(item, "icon"), icon, "");
    else slot(item, "icon")?.remove();
  }
  item.querySelector<HTMLElement>("[style*='--cat']")?.style.setProperty("--cat", color);
  const badge = slot(item, "badge");
  if (badge) {
    badge.textContent = catName;
    badge.style.background = color;
    badge.style.color = inkOn(color);
  }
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
  const limit = Number(el.dataset.limit);
  if (limit > 0) places = places.slice(0, limit);
  const nodes = places.map((place) => {
    const item = clone(el);
    if (item)
      fillPlace(
        item,
        place,
        cats.find((c) => c.slug === place.category),
        lang,
      );
    return item;
  });
  replaceItems(el, nodes);
  const section = el.closest<HTMLElement>("[data-hide-empty]");
  if (section) section.hidden = places.length === 0;
}

/** The contact panel of a place's page. */
function renderBizInfo(el: Element, value: unknown, ctx: HydrateContext): void {
  const place = value as Business | undefined;
  if (!place || typeof place !== "object") return;
  const lang = langOf(el);
  const category = categoriesOf(ctx.store as Store).find((c) => c.slug === place.category);
  const color = safeColor(category?.color);

  const chip = slot<HTMLAnchorElement>(el, "category");
  if (chip) {
    chip.textContent = categoryName(category, lang);
    chip.style.background = color;
    chip.style.color = inkOn(color);
    setHref(chip, categoryHref(lang, place.category));
  }
  const address = bizAddress(place, lang);
  setText(el, "address", address);
  setHidden(el, "address-row", !address);

  const phones = slot(el, "phones");
  if (phones) {
    const links = phoneLinks(place.phone);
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
    setHidden(el, "phone-row", links.length === 0);
    setText(el, "phone-raw", place.phone ?? "");
    setHidden(el, "phone-raw", links.map((p) => p.display).join(", ") === (place.phone ?? "").trim());
  }
  const emails = emailList(place.email);
  const mail = slot<HTMLAnchorElement>(el, "email");
  if (mail && emails[0]) {
    mail.href = `mailto:${emails[0]}`;
    setText(el, "email-text", emails[0]);
  }
  setHidden(el, "email-row", emails.length === 0);
  const web = websiteHref(place.website);
  const site = slot<HTMLAnchorElement>(el, "website");
  if (site && web) {
    setHref(site, web);
    setText(el, "website-text", websiteLabel(web));
  }
  setHidden(el, "website-row", !web);
  const maps = mapLinks(place.lat, place.lng);
  setHidden(el, "maps-row", !maps);
  if (maps) {
    setHref(slot(el, "google"), maps.google);
    setHref(slot(el, "waze"), maps.waze);
  }
  const wrap = el.ownerDocument.querySelector<HTMLElement>("[data-photos-empty]");
  if (wrap) {
    wrap.style.setProperty("--cat", color);
    const icon = category?.bigIcon ?? category?.icon;
    const img = wrap.querySelector("img");
    if (icon?.src && img) setImage(img, icon, "");
  }
}

// ---------------------------------------------------------------------------------------------------------------
// Events, upcoming, organizations, prose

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
    } else img?.remove();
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
    const own = entry?.[lang] ?? entry?.he;
    setText(item, "title", own?.title ?? "");
    setText(item, "text", own?.text ?? "");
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
    const own = org?.[lang] ?? org?.he;
    setImage(slot(item, "logo"), org.logo, own?.name ?? "");
    setHidden(item, "logo-wrap", !org.logo?.src);
    setText(item, "name", own?.name ?? "");
    setText(item, "location-text", own?.location ?? "");
    setHidden(item, "location", !own?.location);
    const text = slot(item, "text");
    if (text) {
      text.replaceChildren(
        ...list<string>(own?.paragraphs).map((p) => {
          const para = document.createElement("p");
          para.textContent = p;
          return para;
        }),
      );
    }
    const phone = phoneLinks(org.phone)[0];
    setHidden(item, "phone-row", !phone);
    if (phone) {
      setHref(slot(item, "phone"), phone.href, { allowMailTel: true });
      setText(item, "phone-text", phone.display);
    }
    const email = emailList(org.email)[0];
    setHidden(item, "email-row", !email);
    if (email) {
      setHref(slot(item, "email"), `mailto:${email}`, { allowMailTel: true });
      setText(item, "email-text", email);
    }
    const web = websiteHref(org.website);
    setHidden(item, "website-row", !web);
    if (web) {
      setHref(slot(item, "website"), web);
      setText(item, "website-text", websiteLabel(web));
    }
    return item;
  });
  replaceItems(el, nodes);
}

function renderProse(el: Element, value: unknown): void {
  const doc = el.ownerDocument;
  const nodes = proseBlocks(list<string>(value).map(String)).map((block) => {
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

export const renderers: Record<string, (el: Element, value: unknown, ctx: HydrateContext) => void> = {
  places: renderPlaces,
  bizInfo: renderBizInfo,
  events: (el, value) => renderEvents(el, value),
  upcoming: (el, value) => renderUpcoming(el, value),
  orgs: (el, value) => renderOrgs(el, value),
  prose: (el, value) => renderProse(el, value),
};

// ---------------------------------------------------------------------------------------------------------------
// Values that many elements repeat

let youtube: YouTubeFacadesHandle | null = null;
export function setYouTubeFacades(handle: YouTubeFacadesHandle): void {
  youtube = handle;
}

/** `config.onHydrate`: category counts, brand patterns, contact links, the video and the contact forms. */
export function onHydrate(raw: Record<string, unknown>, ctx: OnHydrateContext): void {
  const store = raw as Store;
  const root = ctx.root;
  const doc = root instanceof Document ? root : document;

  const counts: Record<Lang, Record<string, number>> = { he: {}, ar: {} };
  for (const lang of ["he", "ar"] as const) {
    for (const place of visibleBusinesses(list<Business>(store.businesses?.items), lang)) {
      counts[lang][place.category] = (counts[lang][place.category] ?? 0) + 1;
    }
  }
  for (const el of root.querySelectorAll<HTMLElement>("[data-count-for]")) {
    const lang = langOf(el);
    const n = counts[lang][el.dataset.countFor ?? ""] ?? 0;
    const label = el.dataset.countLabel ?? "{n}";
    el.textContent = label.replace("{n}", String(n));
  }

  const brand = store.site?.brand;
  const header = sanitizeUrl(brand?.headerPattern?.src ?? "");
  const footer = sanitizeUrl(brand?.footerPattern?.src ?? "");
  if (header) doc.documentElement.style.setProperty("--header-pattern", `url(${JSON.stringify(header)})`);
  if (footer) doc.documentElement.style.setProperty("--footer-pattern", `url(${JSON.stringify(footer)})`);

  const contact = store.site?.contact;
  if (contact) {
    const tel = sanitizeUrl(contact.phoneHref, { allowMailTel: true });
    if (tel) for (const a of root.querySelectorAll<HTMLAnchorElement>("a[data-contact-phone]")) a.href = tel;
    if (contact.email) for (const a of root.querySelectorAll<HTMLAnchorElement>("a[data-contact-email]")) a.href = `mailto:${contact.email}`;
    if (contact.whatsappNumber) {
      for (const a of root.querySelectorAll<HTMLAnchorElement>("a[data-wa-text]")) a.href = whatsappLink(contact.whatsappNumber, a.dataset.waText);
    }
    for (const form of root.querySelectorAll<HTMLFormElement>("[data-inquiry-form]")) {
      if (contact.whatsappNumber) form.dataset.whatsapp = contact.whatsappNumber;
      if (contact.email) form.dataset.email = contact.email;
      if (contact.phone) form.dataset.phone = contact.phone;
    }
  }

  const video = store.site?.youtubeVideo;
  const id = parseYouTubeId(video?.id ?? "");
  if (video && id) {
    for (const facade of root.querySelectorAll<HTMLElement>("[data-youtube]")) {
      const lang = langOf(facade);
      const title = (lang === "ar" ? video.titleAr : video.titleHe) || "";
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

  // The map thumbnail opens its own photo in the lightbox.
  const map = sanitizeUrl((store.site?.mapImage as ImageAsset | undefined)?.src ?? "");
  if (map) for (const a of root.querySelectorAll<HTMLAnchorElement>("a[data-map-zoom]")) a.href = map;

  for (const el of root.querySelectorAll<HTMLElement>("[data-ref-hidden-empty]")) {
    const value = resolveRef(raw, el.dataset.refHiddenEmpty ?? "");
    el.hidden = Array.isArray(value) ? value.length === 0 : !value;
  }
}
