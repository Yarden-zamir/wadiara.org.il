// @ts-check
import { defineConfig } from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import { buildVersion } from "./build-version.mjs";

export default defineConfig({
  site: "https://wadiara.org.il",
  output: "static",
  trailingSlash: "always",
  compressHTML: true,
  build: { format: "directory" },
  // Every same-site link prefetches on hover or focus. PrefetchGuard.astro marks links to /admin and /_kitshn/
  // with data-astro-prefetch="false", including the ones kitshn-cms adds at runtime.
  prefetch: { prefetchAll: true, defaultStrategy: "hover" },
  vite: {
    plugins: [tailwindcss()],
    define: { __BUILD_VERSION__: JSON.stringify(buildVersion()) },
    // kitshn-cms loads its HEIC decoder (owner uploads only) as its own large chunk.
    build: { chunkSizeWarningLimit: 2500 },
  },
});
