// /admin/: the full-page Content Studio, drafts/submissions and the inquiries inbox from kitshn-cms. Signed-out
// visitors and Members without `control` see a sign-in gate; on PR preview hosts, direct editing is disabled and
// editors are sent to the production Studio (where Live Preview drives the PR preview iframe safely).
import { mountCmsStudio } from "kitshn-cms/editor";
import { cmsBaseConfig, PRODUCTION_ADMIN_URL } from "../lib/cmsConfig";
import { pathLang } from "../lib/i18n";
import type { Lang } from "../lib/types";

/** The language of the page the owner came from, so "back to site" returns there; Hebrew otherwise. */
function siteLang(): Lang {
  try {
    const from = document.referrer ? new URL(document.referrer) : null;
    if (from && from.origin === location.origin) return pathLang(from.pathname);
  } catch {
    // An unreadable referrer falls through to Hebrew.
  }
  return "he";
}

function renderPreviewNotice(container: HTMLElement): void {
  const wrap = document.createElement("div");
  wrap.className = "kcms-gate";
  const msg = document.createElement("p");
  msg.textContent = "זוהי תצוגה מקדימה של קוד (PR). כדי לערוך תוכן, לנהל טיוטות או לצפות בתצוגה חיה, פתחו את סטודיו התוכן באתר הראשי.";
  const link = document.createElement("a");
  link.href = PRODUCTION_ADMIN_URL;
  link.className = "kcms-btn kcms-btn-primary";
  link.rel = "noopener noreferrer";
  link.textContent = "פתיחת סטודיו התוכן הראשי";
  wrap.append(msg, link);
  container.classList.add("kcms-root", "kcms-root-page");
  container.setAttribute("dir", "rtl");
  container.setAttribute("lang", "he");
  container.replaceChildren(wrap);
}

const container = document.querySelector<HTMLElement>("#studio");
if (container) {
  const config = cmsBaseConfig(siteLang());
  if (config.previewMode) renderPreviewNotice(container);
  else void mountCmsStudio(container, config);
}
