/**
 * The one client entry of every public page: the shared widgets, the menu, the directory and contact forms, published
 * CMS edits and, for owners, the editor. Anonymous visitors get the footer's quiet owner login; Members with `control`
 * get the owner toolbar.
 */
import type { EditorConfig } from "kitshn-cms/editor";
import { hydrateCms } from "kitshn-cms/hydrate";
import { initLightbox, initSlideshow, initYouTubeFacades } from "kitshn-cms/widgets";
import { collectTemplates, onAfterHydrate, onHydrate, renderGallery, renderers, setYouTubeFacades } from "./cmsRender";
import { initInquiryForms } from "./contactForm";
import { initDirectory } from "./directory";
import { initMenus } from "./nav";
import { mountNewItemPage } from "./newItemPage";
import { pageLang, pageStrings } from "./strings";

const lang = pageLang();
const strings = pageStrings();

// On the 404 page, a place or event added in the CMS takes the page over before the templates are collected.
const newItem = mountNewItemPage.prepare();

/** The CMS configuration. Defaults are empty schema shapes (`createEmptyStore`); live content hydrates from SiteDO. */
async function loadConfig(): Promise<EditorConfig> {
  const { cmsBaseConfig } = await import("../lib/cmsConfig");
  return {
    ...cmsBaseConfig(lang),
    renderers,
    renderGallery,
    onHydrate,
    // The footer login and owner button speak the page's language (the editor UI itself is Hebrew).
    ...(lang === "ar" ? { strings: { he: { ownerLogin: "دخول الإدارة", editSite: "تحرير الموقع" } } } : {}),
  };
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
 * Registers /sw.js (src/pages/sw.js.ts) once the page has loaded and gone idle, then asks it to warm the main pages
 * unless the visitor has Data Saver on. Never on /admin/, and not under `astro dev`.
 */
function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator) || location.pathname.startsWith("/admin")) return;
  // A deploy's new worker takes over while this page is open; it starts with an empty page cache.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!saveData()) navigator.serviceWorker.controller?.postMessage({ type: "PRECACHE" });
  });
  const register = async () => {
    try {
      await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      const ready = await navigator.serviceWorker.ready;
      if (!saveData()) ready.active?.postMessage({ type: "PRECACHE" });
    } catch (error) {
      console.warn("[wadiara] service worker unavailable", error);
    }
  };
  const idle = () =>
    "requestIdleCallback" in window ? requestIdleCallback(() => void register(), { timeout: 4000 }) : setTimeout(() => void register(), 1500);
  if (document.readyState === "complete") idle();
  else window.addEventListener("load", idle, { once: true });
}

// A prerendered page reads the published content and the session when it is shown, not while it waits.
whenActivated(() => {
  void (async () => {
    const config = await loadConfig();
    const runtime = await hydrateCms(config);
    // A place or event added in the Studio: its address serves the 404 page until the next build.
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
    // The editor is its own chunk: it renders the footer login for visitors, the toolbar for the owner, or the preview banner.
    const { initCmsEditor } = await import("kitshn-cms/editor");
    await initCmsEditor(config);
    if (!config.previewMode) registerServiceWorker();
  })();
});
