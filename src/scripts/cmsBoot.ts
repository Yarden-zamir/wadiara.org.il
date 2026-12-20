/**
 * The one client entry of every public page: the shared widgets, the menu, the directory and contact forms, published
 * CMS edits and, for owners (or draft/preview sessions), the lazily loaded editor. Anonymous visitors keep a quiet
 * localized /admin/ link with 0 bytes of editor JS or Studio CSS; Members with `control` load the owner toolbar.
 */
import { getMe } from "kitshn-cms/client";
import { getActiveDraftId } from "kitshn-cms/drafts";
import type { EditorConfig } from "kitshn-cms/editor";
import { hydrateCms, type CmsManifest, type HydrateRuntime } from "kitshn-cms/hydrate";
import studioCssUrl from "kitshn-cms/styles.css?url";
import { initLightbox, initSlideshow, initYouTubeFacades } from "kitshn-cms/widgets";
import { collectTemplates, onAfterHydrate, onHydrate, renderGallery, renderers, setYouTubeFacades } from "./cmsRender";
import { initInquiryForms } from "./contactForm";
import { initDirectory } from "./directory";
import { initMenus } from "./nav";
import { mountNewItemPage } from "./newItemPage";
import { pageLang, pageStrings } from "./strings";

const lang = pageLang();
const strings = pageStrings();

// On the 404 page, a category, place or event added in the CMS takes the page over before the templates are collected.
const newItem = mountNewItemPage.prepare();

/** Reads the build-time CMS manifest from <meta name="kcms-built-manifest">, skipped when 404 new-item mounting is active. */
function readBuiltManifest(): CmsManifest | undefined {
  if (newItem.active) return undefined;
  const raw = document.querySelector<HTMLMetaElement>('meta[name="kcms-built-manifest"]')?.content;
  if (!raw) return undefined;
  try {
    const parsed = JSON.parse(raw) as CmsManifest;
    if (parsed && typeof parsed === "object" && parsed.sections && Object.keys(parsed.sections).length > 0) {
      return parsed;
    }
  } catch {
    // Ignore malformed build manifest metadata.
  }
  return undefined;
}

/** The CMS configuration. Defaults are empty schema shapes (`createEmptyStore`); live content hydrates from SiteDO. */
async function loadConfig(): Promise<EditorConfig> {
  const { cmsBaseConfig } = await import("../lib/cmsConfig");
  const builtManifest = readBuiltManifest();
  return {
    ...cmsBaseConfig(lang),
    ...(builtManifest ? { builtManifest } : {}),
    renderers,
    renderGallery,
    onHydrate,
  };
}

/** Injects the full kitshn-cms Studio stylesheet on demand so anonymous pages load 0 B of Studio CSS. */
let studioStylesPromise: Promise<void> | null = null;
function loadStudioStyles(): Promise<void> {
  if (studioStylesPromise) return studioStylesPromise;
  if (document.querySelector('link[rel="stylesheet"][data-kcms-studio-css]')) {
    studioStylesPromise = Promise.resolve();
    return studioStylesPromise;
  }
  studioStylesPromise = new Promise<void>((resolve) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = studioCssUrl;
    link.setAttribute("data-kcms-studio-css", "");
    link.addEventListener("load", () => resolve(), { once: true });
    link.addEventListener("error", () => resolve(), { once: true });
    document.head.appendChild(link);
  });
  return studioStylesPromise;
}

/** Renders the lightweight localized /admin/ link in footer auth slots with 0 bytes of editor JS or Studio CSS. */
function renderPublicAuthSlots(): void {
  for (const slot of document.querySelectorAll<HTMLElement>("[data-cms-auth-slot]")) {
    const slotLang = slot.closest("[lang]")?.getAttribute("lang") === "ar" ? "ar" : lang;
    const link = document.createElement("a");
    link.href = slotLang === "ar" ? "/admin/?lang=ar" : "/admin/";
    link.className = "kcms-auth-btn";
    link.rel = "nofollow";
    link.setAttribute("data-astro-prefetch", "false");
    link.setAttribute("data-no-prerender", "");
    link.textContent = slotLang === "ar" ? "دخول الإدارة" : "כניסת מנהל";
    slot.replaceChildren(link);
  }
}

collectTemplates();
initMenus();
initLightbox();
for (const slideshow of document.querySelectorAll("[data-slideshow]")) initSlideshow(slideshow);
setYouTubeFacades(initYouTubeFacades(document));
onAfterHydrate(initDirectory(strings));
onAfterHydrate(initInquiryForms(strings));

/** Runs `start` once the page is shown: at once, or when a page Chrome prerendered on hover becomes visible. */
function whenActivated(start: () => void): void {
  if ((document as Document & { prerendering?: boolean }).prerendering) {
    document.addEventListener("prerenderingchange", start, { once: true });
  } else start();
}

const saveData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;

/**
 * Registers /sw.js (src/pages/sw.js.ts) once the page has loaded and gone idle, then delays `PRECACHE` by 3000ms +
 * idle unless Data Saver, `?draft=`, or `previewMode` is active. Never on /admin/, and not under `astro dev`.
 */
function registerServiceWorker(opts: { previewMode: boolean; draftParam: string }): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || location.pathname.startsWith("/admin")) return;
  const canPrecache = () =>
    !saveData() && !opts.previewMode && !new URLSearchParams(location.search).has(opts.draftParam);

  let precacheTimer: number | null = null;
  const schedulePrecache = (worker: ServiceWorker | null | undefined) => {
    if (!worker || !canPrecache()) return;
    if (precacheTimer !== null) clearTimeout(precacheTimer);
    precacheTimer = window.setTimeout(() => {
      precacheTimer = null;
      if (!canPrecache()) return;
      const send = () => {
        if (canPrecache()) worker.postMessage({ type: "PRECACHE" });
      };
      if ("requestIdleCallback" in window) requestIdleCallback(send, { timeout: 4000 });
      else send();
    }, 3000);
  };

  // A deploy's new worker takes over while this page is open; it starts with an empty page cache.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    schedulePrecache(navigator.serviceWorker.controller);
  });
  const register = async () => {
    try {
      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const ready = await navigator.serviceWorker.ready;
      schedulePrecache(ready.active);
    } catch (error) {
      console.warn("[wadiara] service worker unavailable", error);
    }
  };
  const idle = () =>
    "requestIdleCallback" in window ? requestIdleCallback(() => void register(), { timeout: 4000 }) : setTimeout(() => void register(), 1500);
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
}

function attachNewItemHandlers(runtime: HydrateRuntime): void {
  // A category, place or event added in the Studio: its address serves the 404 page until the next build.
  if (newItem.mount(runtime.store)) {
    collectTemplates();
    runtime.apply(runtime.store, "load");
  }
  document.addEventListener("kcms:hydrated", (event) => {
    const detail = (event as CustomEvent<{ store?: Record<string, unknown>; reason?: string }>).detail;
    if (detail?.reason === "preview" && detail.store && newItem.mount(detail.store)) {
      collectTemplates();
      runtime.apply(detail.store, "preview");
    }
  });
}

// A prerendered page reads the published content and the session when it is shown, not while it waits.
whenActivated(() => {
  void (async () => {
    const config = await loadConfig();
    const draftParam = typeof config.drafts === "object" && config.drafts?.param ? config.drafts.param : "draft";
    const hasDraft = Boolean(getActiveDraftId(undefined, draftParam));
    const previewMode = Boolean(config.previewMode);

    if (hasDraft || previewMode) {
      const [runtime, , { initCmsEditor }] = await Promise.all([
        hydrateCms(config),
        loadStudioStyles(),
        import("kitshn-cms/editor"),
      ]);
      attachNewItemHandlers(runtime);
      await initCmsEditor(config);
      return;
    }

    renderPublicAuthSlots();
    const [runtime, me] = await Promise.all([hydrateCms(config), getMe()]);
    attachNewItemHandlers(runtime);

    if (me.signedIn && me.canControl) {
      const [, { initCmsEditor }] = await Promise.all([loadStudioStyles(), import("kitshn-cms/editor")]);
      for (const slot of document.querySelectorAll("[data-cms-auth-slot]")) slot.replaceChildren();
      await initCmsEditor(config);
    }

    registerServiceWorker({ previewMode, draftParam });
  })();
});
