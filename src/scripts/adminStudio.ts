// /admin/: the full-page Content Studio, drafts/submissions and the inquiries inbox from kitshn-cms. Signed-out
// visitors and Members without `control` see a sign-in gate; on PR preview hosts, direct editing is disabled and
// editors are sent to the production Studio (where Live Preview drives the PR preview iframe safely).
import { mountCmsStudio } from "kitshn-cms/editor";
import { cmsBaseConfig, PRODUCTION_ADMIN_URL } from "../lib/cmsConfig";
import { pathLang } from "../lib/i18n";
import type { Lang } from "../lib/types";

/** Detects initial Studio UI language from `?lang=ar|he` or a same-origin `/ar/` referrer; Hebrew otherwise. */
function siteLang(): Lang {
  try {
    const param = new URLSearchParams(location.search).get("lang")?.trim().toLowerCase();
    if (param === "ar" || param === "he") return param;
    const from = document.referrer ? new URL(document.referrer) : null;
    if (from && from.origin === location.origin) return pathLang(from.pathname);
  } catch {
    // An unreadable query or referrer falls through to Hebrew.
  }
  return "he";
}

function renderPreviewNotice(container: HTMLElement, lang: Lang): void {
  const isAr = lang === "ar";
  const wrap = document.createElement("div");
  wrap.className = "kcms-gate";
  const msg = document.createElement("p");
  msg.textContent = isAr
    ? "هذه معاينة برمجية (PR). لتعديل المحتوى أو إدارة المسودات أو فتح المعاينة الحية، افتحوا استوديو المحتوى في الموقع الرئيسي."
    : "זוהי תצוגה מקדימה של קוד (PR). כדי לערוך תוכן, לנהל טיוטות או לצפות בתצוגה חיה, פתחו את סטודיו התוכן באתר הראשי.";
  const link = document.createElement("a");
  link.href = isAr ? `${PRODUCTION_ADMIN_URL}?lang=ar` : PRODUCTION_ADMIN_URL;
  link.className = "kcms-btn kcms-btn-primary";
  link.rel = "noopener noreferrer";
  link.textContent = isAr ? "فتح استوديو المحتوى الرئيسي" : "פתיחת סטודיו התוכן הראשי";
  wrap.append(msg, link);
  container.classList.add("kcms-root", "kcms-root-page");
  container.setAttribute("dir", "rtl");
  container.setAttribute("lang", lang);
  container.replaceChildren(wrap);
}

const container = document.querySelector<HTMLElement>("#studio");
if (container) {
  const lang = siteLang();
  const config = cmsBaseConfig(lang);
  document.documentElement.lang = lang;
  document.title = lang === "ar" ? `إدارة الموقع | ${config.siteName}` : `ניהול האתר | ${config.siteName}`;
  if (config.previewMode) renderPreviewNotice(container, lang);
  else void mountCmsStudio(container, config);
}
