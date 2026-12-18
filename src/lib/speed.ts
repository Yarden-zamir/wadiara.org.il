/**
 * Navigation speedups: the Speculation Rules that prerender public pages on hover, and the service worker's precache
 * list. Nothing here touches /admin/ or /_kitshn/: the Studio, sign-in and the Active Site API always go to the network.
 */

const notSpeculated = [
  { not: { href_matches: "/admin" } },
  { not: { href_matches: "/admin/*" } },
  { not: { href_matches: "/_kitshn/*" } },
  { not: { href_matches: "/sw.js" } },
  { not: { selector_matches: "[data-no-prerender]" } },
  { not: { selector_matches: "[download]" } },
  { not: { selector_matches: '[target="_blank"]' } },
];

/** `<script type="speculationrules">` body: prerender on hover (moderate), prefetch on pointer down. */
export const speculationRules = JSON.stringify({
  prerender: [{ source: "document", where: { and: [{ href_matches: "/*" }, ...notSpeculated] }, eagerness: "moderate" }],
  prefetch: [{ source: "document", where: { and: [{ href_matches: "/*" }, ...notSpeculated] }, eagerness: "conservative" }],
});

export const isAdminPath = (path: string): boolean => path === "/admin" || path.startsWith("/admin/");
