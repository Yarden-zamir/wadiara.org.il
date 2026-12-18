import type { APIRoute } from "astro";
import { businessesFor, categories, eventsFor } from "../lib/data";
import { langs, localePath } from "../lib/i18n";

export const prerender = true;

const STATIC = ["/", "/attractions/", "/events/", "/ramadan/", "/gallery/", "/about/", "/partners/", "/municipalities/", "/contact/", "/accessibility/"];

export const GET: APIRoute = ({ site }) => {
  const origin = site ?? new URL("https://wadiara.org.il");
  const paths = langs.flatMap((lang) => [
    ...STATIC.map((path) => localePath(path, lang)),
    ...categories.map((c) => localePath(`/attractions/${c.slug}/`, lang)),
    ...businessesFor(lang).map((b) => localePath(`/attractions/${b.category}/${b.slug}/`, lang)),
    ...eventsFor(lang).map((e) => localePath(`/events/${e.slug}/`, lang)),
  ]);
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((path) => `  <url><loc>${new URL(path, origin).href}</loc></url>`)
    .join("\n")}\n</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
