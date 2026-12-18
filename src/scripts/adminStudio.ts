// /admin/: the full-page Content Studio and the inquiries inbox from kitshn-cms. Signed-out visitors and Members
// without `control` see a sign-in gate; nothing here is readable without the owner's access.
import { mountCmsStudio } from "kitshn-cms/editor";
import { cmsBaseConfig } from "../lib/cmsConfig";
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

const container = document.querySelector<HTMLElement>("#studio");
if (container) void mountCmsStudio(container, cmsBaseConfig(siteLang()));
