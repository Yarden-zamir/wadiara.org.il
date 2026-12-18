import { defineApp, site } from "kitshn";

// Static Astro site on place-edge (Cloudflare R2 + SiteDO SQLite for contact inquiries and CMS edits).
// Anonymous visitors hold `view` through the Public apps Room: they read the site and submit contact inquiries.
// Only signed-in Members with `control` can read or update rows, upload photos, and publish CMS overrides via
// collection `cms` (atomic manifest + immutable section rows).
// Missed addresses serve 404.html, which also renders businesses/events added in the CMS before the next build.
export default defineApp(({ zones }) =>
  site({
    build: "npm ci && npm run build",
    output: "dist",
    hostname: zones.includes("wadiara.org.il") ? ["wadiara", "wadiara.org.il"] : "wadiara",
    suggest: { room: "Public apps" },
    previews: true,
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
