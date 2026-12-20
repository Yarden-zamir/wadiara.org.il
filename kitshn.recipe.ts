import { defineApp, site } from "kitshn";

// Static Astro site on place-edge (Cloudflare R2 + SiteDO SQLite for authoritative CMS content, drafts, submissions and contact inquiries).
// Anonymous visitors hold `view` through the Public apps Room: they read live content, view `?draft=<slug>` previews and submit contact inquiries.
// Only signed-in Members with `control` can write `cms`, manage `cms_drafts` / `cms_submissions`, read/update inquiries and upload photos.
// Missed addresses serve 404.html, which also renders categories/businesses/events added in the CMS before the next build.
export default defineApp(({ zones }) =>
  site({
    build: "npm ci && npm run build",
    output: "dist",
    hostname: zones.includes("wadiara.org.il") ? ["wadiara", "wadiara.org.il"] : "wadiara",
    suggest: { room: "Public apps" },
    previews: { suggest: { room: "Public apps" } },
    spa: { fallback: "404.html" },
    uploads: {
      enabled: true,
      maxBytes: 20_000_000,
      maxTotalBytes: 1_000_000_000,
      read: "view",
      create: "control",
      delete: "control",
    },
    collections: {
      cms: {
        rules: { read: "view", create: "control", update: "control", delete: "control" },
      },
      cms_drafts: {
        rules: { read: "view", create: "control", update: "control", delete: "control" },
        indexes: ["id"],
      },
      cms_submissions: {
        rules: { read: "control", create: "control", update: "control", delete: "control" },
        indexes: ["draftId"],
      },
      inquiries: {
        shape: {
          fields: {
            name: { type: "string" },
            phone: { type: "string", optional: true },
            email: { type: "string" },
            subject: { type: "string", optional: true },
            message: { type: "string" },
            lang: { type: "string", optional: true },
            page: { type: "string", optional: true },
            status: { type: "string", optional: true },
          },
        },
        rules: { create: "view", read: "control", update: "control", delete: "control" },
        indexes: ["status", "lang"],
        createRateLimit: { max: 5, windowSec: 300 },
        maxCreateBodyBytes: 8192,
      },
    },
  }),
);
